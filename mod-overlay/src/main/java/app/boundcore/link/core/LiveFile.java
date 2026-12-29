package app.boundcore.link.core;

import java.io.IOException;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/** One file for every time the game runs. Written on a thread of its own, so the game never waits for the disk. */
public final class LiveFile {
    private static final DateTimeFormatter NAME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private final LinkedBlockingQueue<String> queue = new LinkedBlockingQueue<>(100_000);
    private final Path file;
    private final Consumer<String> problem;
    private volatile boolean end;
    private Thread thread;

    public LiveFile(Path folder, Consumer<String> problem) {
        file = folder.resolve("live-" + LocalDateTime.now().format(NAME) + ".jsonl");
        this.problem = problem;
    }

    public synchronized void add(String line) {
        if (thread == null) {
            thread = new Thread(this::run, "BoundCore Link");
            thread.setDaemon(true);
            thread.start();
        }
        queue.offer(line);
    }

    private Writer open() throws IOException {
        Files.createDirectories(file.getParent());
        return Files.newBufferedWriter(file, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    private void run() {
        try {
            List<String> batch = new ArrayList<>();
            boolean told = false;
            while (!end || !queue.isEmpty() || !batch.isEmpty()) {
                if (batch.isEmpty()) {
                    String first = queue.poll(500, TimeUnit.MILLISECONDS);
                    if (first == null) continue;
                    batch.add(first);
                    queue.drainTo(batch);
                }
                // Opened for a moment only, so nothing is ever locked while BoundCore reads.
                try (Writer w = open()) {
                    for (String s : batch) w.append(s).append('\n');
                } catch (IOException e) {
                    // Something else, such as a virus scanner, can hold the file for a moment. Then it is tried again, and nothing gets lost.
                    if (!told) problem.accept("BoundCore Link could not write its file and tries again: " + e);
                    told = true;
                    if (end) return;
                    Thread.sleep(1000);
                    continue;
                }
                batch.clear();
                Thread.sleep(200);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public void close() {
        end = true;
        Thread t = thread;
        if (t != null) try {
            t.join(2000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
