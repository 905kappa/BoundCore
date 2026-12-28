// The side menu: every page under a small heading, with what it does when you point at it.
// A new page needs a line in explain, a place in menu, a picture in toolArt and an entry in pages (app.js).
const menu=[['',['home']],['Right now',['live','next','log','market']],['Builds',['sim','builder','mutations']],['Your progress',['profile','library']],['Help',['wiki','tutorial']]]
const explain={
 live:'What the mod sees while you mine: blocks by hand and by your enchants, procs and sales. Press “Look for a mining session” to measure one.',
 home:'Everything on one screen: market, stats and all tools, with eggs, Elder Mines, your pickaxe and what to sell on the right.',
 next:'Enter your shards and gems. It tells you what to buy first, what to buy after that, and how sure the advice is.',
 log:'Measures what you really earn per hour. Press “Look for a mining session”, then mine. Next Move uses the result. Upgrading one enchant by more than 5 levels deletes the session that is running.',
 market:'Compares your saved prices with what each block usually pays, so you know what to sell and what to keep. Also has a price chart for every block.',
 sim:'Pick a goal, such as gems or shards. It finds the best builds for your levels, with pets, and shows every stat they give.',
 builder:'Put your own pickaxe together. It shows what the build gives you, what each enchant adds and which upgrades help most.',
 mutations:'Explains mutations and keeps track of your slots. It lists the enchants that get better when you mutate them.',
 profile:'Your rank, skills, pickaxe and enchant collection on one page, with charts of your gems, shards and XP over time.',
 library:'Enter your level for every enchant here once. All the other tools use these levels.',
 wiki:'Look up any enchant, mine, pet, item or formula. It works offline and fills in your own levels.',
 tutorial:'How to set up and use BoundCore, in eight short steps. Also explains how to read a result.'
}
// One picture per tool, on a grid of 12 by 12: x is solid, o is a lighter shade. Shown at 24 or 36 pixels so the dots stay sharp.
const toolArt={
 live:'............|..oooooooo..|.oo......oo.|oo........oo|o...xxxx...o|...xx..xx...|...x....x...|.....xx.....|....xxxx....|....xxxx....|.....xx.....|............',
 home:'.....xx.....|....xxxx....|...xxxxxx...|..xxxxxxxx..|.xxxxxxxxxx.|xxxxxxxxxxxx|..oooooooo..|..oooooooo..|..ooo..ooo..|..ooo..ooo..|..ooo..ooo..|............',
 next:'............|......x.....|......xx....|......xxx...|oo.xxxxxxx..|oo.xxxxxxxx.|oo.xxxxxxxx.|oo.xxxxxxx..|......xxx...|......xx....|......x.....|............',
 log:'....xxxx....|.....xx.....|...xxxxxx.x.|..xx....xx..|.xx..o...xx.|.x...o....x.|.x...ooo..x.|.x........x.|.xx......xx.|..xx....xx..|...xxxxxx...|............',
 market:'.......xxxxx|.........xxx|........xxxx|...x...xx.xx|..xxx.xx...x|.xx.xxx.....|xx...x......|x.........oo|..........oo|......oo..oo|..oo..oo..oo|..oo..oo..oo',
 sim:'...xxxx.....|..x....x....|.x..oo..x...|x..oooo..x..|x.oooooo.x..|x..oooo..x..|.x..oo..x...|..x....xx...|...xxxx.xx..|.........xx.|..........xx|...........x',
 builder:'..xxxxxx....|.xxxxxxxxoo.|.......xoox.|.......ooxxx|......oo.xxx|.....oo...xx|....oo....xx|...oo.....xx|..oo......xx|.oo.......x.|oo..........|............',
 mutations:'..xxoooooo..|..xx....oo..|...xx..oo...|.....xx.....|...oo..xx...|..ooooooxx..|..oo....xx..|...oo..xx...|.....xx.....|...xx..oo...|..xxoooooo..|..xx....oo..',
 profile:'....xxxx....|...xxxxxx...|...xxxxxx...|...xxxxxx...|....xxxx....|............|..oooooooo..|.oooooooooo.|.oooooooooo.|.oooooooooo.|............|............',
 library:'....x.......|....x.....o.|....x....ooo|...xxx....o.|...xxx......|xxxxxxxxx...|...xxx......|...xxx...o..|....x....o..|....x..ooooo|....x....o..|.........o..',
 wiki:'............|.xxxx..xxxx.|x....xx....x|x.oo.xx.oo.x|x....xx....x|x.oo.xx.oo.x|x....xx....x|x.oo.xx.oo.x|x....xx....x|xxxxxxxxxxxx|.....xx.....|............',
 tutorial:'............|.....xx.....|...xxxxxx...|.xxxxxxxxxx.|xxxxxxxxxxxx|.xxxxxxxxxx.|...xxxxxx..o|..oo.xx.oo.o|..oooooooo.o|..oooooooo.o|...oooooo..o|............'
}
const toolIcon=id=>'<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">'+toolArt[id].split('|').map((r,y)=>[...r].map((c,x)=>c==='.'?'':'<rect x="'+x+'" y="'+y+'" width="1" height="1"'+(c==='o'?' opacity=".55"':'')+'/>').join('')).join('')+'</svg>'
function initMenu(){
 $('menu').innerHTML=menu.map(([head,ids],i)=>'<div role="group"'+(head?' aria-labelledby="menu'+i+'"><h2 id="menu'+i+'">'+head+'</h2>':'>')+ids.map(id=>'<button data-page="'+id+'" aria-label="'+pages[id][0]+'" aria-description="'+explain[id]+'" data-tiphead="'+pages[id][0]+'" data-tip="'+explain[id]+'">'+toolIcon(id)+'<span>'+pages[id][0]+'</span></button>').join('')+'</div>').join('')
}
