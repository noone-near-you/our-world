This folder is the TEMPLATE of what you deploy to Cloudflare Pages (the audio host). See ../MEDIA_CLOUDFLARE.md for the full steps.
Put your audio next to _headers, with exactly the folders the game expects:

  media-site/
    _headers
    music/
      bedroom/…            (the bedroom song picker)
      car/…                (the car radio songs)
      birthday/            bedroom.mp3 outside.mp3 hall.mp3 sakura.mp3 r1.mp3 … r10.mp3
    ambient/<world>/ambient.mp3

NOT here: public/sfx/ (firework.mp3, birds.mp3), birthday_song.mp3's folder is music/birthday/ on THIS site's own public/ — those stay inside the game project.
NEVER put the private files (letter, voice notes) here — they go through the encrypted vault (public/vault/*.bin) in the game project.
