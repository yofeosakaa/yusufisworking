// All content for yusufisworking.com lives here. Edit this file, not the markup.
window.SITE = {
  name: 'YUSUF',
  tagline: 'filmmaker · editor · music',

  links: {
    films: 'https://films.yusufisworking.com',
    edit: 'https://edit.yusufisworking.com',
    music: 'https://music.yusufisworking.com',
    calendly: 'https://calendly.com/yusufosaka/yusuf-meeting',
    email: 'sayusuf777@gmail.com',
    instagram: 'https://www.instagram.com/yusufosakaa/',
    x: 'https://twitter.com/FilmsYusuf'
  },

  // Quiet background texture that loops after the first click (volume 0–1)
  ambience: { src: 'assets/audio/ambience.mp3', volume: 0.22 },

  // The three doors
  doors: [
    { id: 'films', title: 'Films', sub: '7 short films', tint: '#3DFF7A' },
    { id: 'edit', title: 'Editing', sub: '60M+ views on YouTube', tint: '#5AA8FF' },
    { id: 'music', title: 'Music', sub: 'locked · play to unlock', subUnlocked: 'yofe_ · unlocked', tint: '#C97BE8' }
  ],

  // Short fade shown before going to films / editing
  transitions: {
    films: { label: 'opening films', color: '#031A08' },
    edit: { label: 'opening editing', color: '#0A246A' }
  },

  // demo beats — unlocked by the tape game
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

  // by the lake — unlocked by the two-level lake game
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
