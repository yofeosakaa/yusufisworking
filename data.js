// All content for yusufisworking.com lives here. Edit this file, not the markup.
window.SITE = {
  name: 'YUSUF',
  tagline: 'pick a door',

  links: {
    films: 'https://films.yusufisworking.com',
    edit: 'https://edit.yusufisworking.com',
    music: 'https://music.yusufisworking.com',
    calendly: 'https://calendly.com/yusufosaka/yusuf-meeting',
    email: 'sayusuf777@gmail.com',
    instagram: 'https://www.instagram.com/yusufosakaa/',
    x: 'https://twitter.com/FilmsYusuf'
  },

  // Quiet background texture that loops after the dial-up sound (volume 0–1)
  ambience: { src: 'assets/audio/ambience.mp3', volume: 0.22 },

  // The three big doors in the main window
  doors: [
    { id: 'films', title: 'FILMMAKING PORTFOLIO', sub: '7 short films', screen: ['#0E4A1E', '#031A08'], glow: 'rgba(61,255,122,.75)' },
    { id: 'edit', title: 'YOUTUBE EDITING PORTFOLIO', sub: '60M+ views', screen: ['#1A3FB0', '#000060'], glow: 'rgba(80,170,255,.85)' },
    { id: 'music', title: 'MUSIC (LOCKED)', titleUnlocked: 'MUSIC', sub: 'beat the game to get in', subUnlocked: 'yofe_ unlocked', screen: ['#4A1E6A', '#12061E'], glow: 'rgba(201,123,232,.85)' }
  ],

  // Loader shown for ~2.8s before redirecting
  transitions: {
    films: { file: 'films.exe', url: 'films.yusufisworking.com', blocks: '#031A08', bar: '#3DFF7A' },
    edit: { file: 'editing.exe', url: 'edit.yusufisworking.com', blocks: '#000080', bar: '#1084D0' }
  },

  // demo_beats.tape — unlocked by tape_align.exe
  demoTape: {
    title: 'year old demo beats',
    sub: 'yofe_ · side A · 4 demos',
    tracks: [
      { no: 'A1', title: 'pianos', length: '1:06', src: 'assets/audio/pianos.mp3' },
      { no: 'A2', title: 'made this', length: '2:15', src: 'assets/audio/made-this.mp3' },
      { no: 'A3', title: 'by the lake', length: '1:14', src: 'assets/audio/by-the-lake-demo.mp3' },
      { no: 'A4', title: 'neotokyo (v1)', length: '1:45', src: 'assets/audio/neotokyo-v1.mp3' }
    ]
  },

  // by_the_lake.exe — unlocked by the two-level lake game
  unreleased: {
    title: 'by the lake',
    tag: 'UNRELEASED',
    sub: 'yofe_ · not out anywhere yet',
    cover: 'assets/img/by-the-lake-cover.jpg',
    src: 'assets/audio/by-the-lake-unreleased.mp3',
    length: '1:48'
  },

  // Game tuning (tick = 60ms unless noted)
  games: {
    yofeCatch: { notesToWin: 10, lives: 3, noteEvery: 9, staticEvery: 13, areaW: 400, areaH: 280 },
    tapeAlign: { hitsInARow: 3, startZone: 0.22, zoneShrink: 0.72, startSpeed: 0.018, speedUp: 1.3, tickMs: 30 },
    lake: {
      1: { need: 8, spawnEvery: 12, lightLife: 30, drift: 0, eyeEvery: 0, timeTicks: 417 },
      2: { need: 12, spawnEvery: 9, lightLife: 22, drift: 2.2, eyeEvery: 22, eyeLife: 45, lives: 3, timeTicks: 417 }
    }
  }
};
