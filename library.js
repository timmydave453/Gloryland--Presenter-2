const song = (id,title,author,parts) => ({id,title,author,type:'song',slides:parts.map(([label,body])=>({label,body,theme:'worship'}))});
export const songs = [
  song('amazing','Amazing Grace','John Newton',[
    ['Verse 1','Amazing grace! how sweet the sound\nThat saved a wretch like me!\nI once was lost, but now am found,\nWas blind, but now I see.'],
    ['Verse 2','’Twas grace that taught my heart to fear,\nAnd grace my fears relieved;\nHow precious did that grace appear\nThe hour I first believed!'],
    ['Verse 3','Through many dangers, toils, and snares,\nI have already come;\n’Tis grace hath brought me safe thus far,\nAnd grace will lead me home.'],
    ['Verse 4','The Lord has promised good to me,\nHis word my hope secures;\nHe will my shield and portion be,\nAs long as life endures.'],
    ['Verse 5','Yes, when this flesh and heart shall fail,\nAnd mortal life shall cease,\nI shall possess, within the veil,\nA life of joy and peace.'],
    ['Verse 6','The earth shall soon dissolve like snow,\nThe sun forbear to shine;\nBut God, who called me here below,\nWill be forever mine.']
  ]),
  song('holy','Holy, Holy, Holy','Reginald Heber',[
    ['Verse 1','Holy, holy, holy! Lord God Almighty!\nEarly in the morning our song shall rise to thee.\nHoly, holy, holy! Merciful and mighty!\nGod in three persons, blessed Trinity!'],
    ['Verse 2','Holy, holy, holy! All the saints adore thee,\nCasting down their golden crowns around the glassy sea;\nCherubim and seraphim falling down before thee,\nWhich wert, and art, and evermore shalt be.'],
    ['Verse 3','Holy, holy, holy! Though the darkness hide thee,\nThough the eye of sinful man thy glory may not see,\nOnly thou art holy; there is none beside thee,\nPerfect in power, in love, and purity.'],
    ['Verse 4','Holy, holy, holy! Lord God Almighty!\nAll thy works shall praise thy name, in earth, and sky, and sea;\nHoly, holy, holy! Merciful and mighty!\nGod in three persons, blessed Trinity!']
  ]),
  song('be-thou','Be Thou My Vision','Mary E. Byrne and Eleanor H. Hull',[
    ['Verse 1','Be Thou my Vision, O Lord of my heart;\nNaught be all else to me, save that Thou art;\nThou my best thought, by day or by night,\nWaking or sleeping, Thy presence my light.'],
    ['Verse 2','Be Thou my Wisdom, and Thou my true Word;\nI ever with Thee and Thou with me, Lord;\nThou my great Father, I Thy true son;\nThou in me dwelling, and I with Thee one.'],
    ['Verse 3','Be Thou my battle Shield, Sword for the fight;\nBe Thou my Dignity, Thou my Delight;\nThou my soul’s Shelter, Thou my high Tower;\nRaise Thou me heavenward, O Power of my power.'],
    ['Verse 4','Riches I heed not, nor man’s empty praise,\nThou mine Inheritance, now and always;\nThou and Thou only, first in my heart,\nHigh King of Heaven, my Treasure Thou art.'],
    ['Verse 5','High King of Heaven, my victory won,\nMay I reach Heaven’s joys, O bright Heaven’s Sun!\nHeart of my own heart, whatever befall,\nStill be my Vision, O Ruler of all.']
  ]),
  song('doxology','Doxology','Thomas Ken',[
    ['Verse 1','Praise God, from whom all blessings flow;\nPraise Him, all creatures here below;\nPraise Him above, ye heavenly host;\nPraise Father, Son, and Holy Ghost.']
  ])
];
export const themes = {worship:'Worship', dawn:'Dawn', midnight:'Midnight', paper:'Paper', mountains:'Blue Hour', ocean:'Ocean Dawn', aurora:'Aurora Motion', ember:'Ember Motion', tide:'Tide Motion'};
export const starter = [
  {id:'welcome',type:'slides',title:'Sunday Welcome',slides:[
    {label:'Welcome',body:'Welcome to\nSunday Service',sub:'WE’RE GLAD YOU’RE HERE',theme:'worship'},
    {label:'Before we begin',body:'Take a moment\nto say hello',sub:'SUNDAY SERVICE',theme:'dawn'},
    {label:'Opening prayer',body:'Let us pray',sub:'SUNDAY SERVICE',theme:'midnight'}
  ]},
  songs[0],
  {id:'opening',title:'John 3:16',type:'scripture',slides:[{label:'John 3:16 · KJV',body:'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',theme:'midnight',sub:'JOHN 3:16 · KJV'}]},
  songs[1],
  {id:'announcements',type:'slides',title:'Announcements',slides:[{label:'Announcements',body:'Church Announcements',theme:'dawn'}]}
];
