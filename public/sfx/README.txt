Voice reaction files used by the game (public/sfx/):

  MALE
  male_mm_hmm.mp3   → hmm, hm, mm, agree   (warm agreement)
  male_uhh.mp3      → uhh, oh              (surprised "huh?")
  man_laugh.mp3     → heh, chuckle, laugh  (tease / amused)
  man_hug.mp3       → hug                  (his hug reaction)

  FEMALE
  girl-giggle.mp3   → giggle, hehe, smile, softlaugh, girllaugh
  girl_scared.mp3   → shy                  (nervous / startled)
  girl_sigh.mp3     → sigh, breath         (content / soft breath)
  female_mm.mp3     → female_mm            (rare — only special soft moments)
  girl_hugging.wav  → hug_girl             (her hug reaction)

  ACTIONS / SPECIAL
  kiss.mp3          → kiss
  slap.wav          → slap
  moan.mp3          → moan (intimate)
  sleeping.mp3      → sleeping

Volumes are set in src/audio/audio.ts → SFX_FILES

  BIRDS (tulip world "Little birds" button)
  birds.mp3         → put your own bird sound here. Plays when the button is pressed, fades out as the birds leave.
                      Volume / file name: src/audio/bdayAudio.ts → BIRDS_VOLUME / BIRDS_FILE
                      (if the file is missing, the built-in garden birdsong plays instead)

  FIREWORKS (birthday ceremony celebration + the last sakura scene)
  firework.mp3      → your firework sound effect: ONE burst (whoosh → boom → crackle), about 2–4 seconds.
                      Plays for every firework (overlapping, at most one new copy every 0.3 s).
                      Volume / file name: src/audio/proposalAudio.ts → FIREWORK_VOLUME / FIREWORK_FILE
                      (if the file is missing, the built-in synthesized fireworks play instead)
