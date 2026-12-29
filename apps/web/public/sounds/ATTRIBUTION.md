# Sound asset attribution

License and source attribution for every audio asset shipped under `apps/web/public/sounds/`. Each entry MUST record the source and license before the asset ships in a release; `pending` entries are tracked under issue #128 and block its acceptance criteria.

| Asset | Used for | Source | License |
| --- | --- | --- | --- |
| `bgm_story_loop.mp3` | Homepage story BGM loop | pending | pending |
| `comic_1.mp3` | Story narration, scene 1 | pending | pending |
| `comic_2_3.mp3` | Story narration, scenes 2–3 (merged) | pending | pending |
| `comic_4.mp3` | Story narration, scene 4 | pending | pending |
| `comic_5.mp3` | Story narration, scene 5 | pending | pending |
| `comic_6.mp3` | Story narration, scene 6 | pending | pending |
| `comic_band.mp3` | Story narration, band scene | pending | pending |
| `rock_move.mp3` | Statue hold-turn loop | pending | pending |
| `select.mp3` | Classrooms menu toggle and submenu link clicks | SND01 "sine" kit by Yasuhiro Tsuchiya, snd.dev (Dentsu free UX sound library) — `select.wav` converted to 128 kbps MP3; https://snd.dev/ (kit download: https://snd.dev/assets/sounds/SND01_sine.zip) | snd.dev terms of use — free for personal and corporate, commercial and non-commercial use; unmodified redistribution/sale and trademark use prohibited |
| `swipe_01.mp3` | Skip-to-end swipe | pending | pending |
| `tap_01.mp3` | Default button click | pending | pending |
| `tap_02.mp3` | Primary-action click | pending | pending |
| `send.mp3` | Message sent in dialogue | generated in-repo with ffmpeg (rising sine chirp with exponential decay) | project-generated, no third-party rights |
| `reply.mp3` | Reply received in dialogue | generated in-repo with ffmpeg (two-note sine chime) | project-generated, no third-party rights |
| `success.mp3` | Success feedback | generated in-repo with ffmpeg (three-note sine arpeggio) | project-generated, no third-party rights |
| `error.mp3` | Error feedback | generated in-repo with ffmpeg (low dissonant sine pair) | project-generated, no third-party rights |
| `toggle_off.mp3` | Sound toggle, off | pending | pending |
| `toggle_on.mp3` | Sound toggle, on | pending | pending |
| `transition_up.mp3` | Hold-to-talk button press feedback (voice input start) | SND01 "sine" kit by Yasuhiro Tsuchiya, snd.dev (Dentsu free UX sound library) — `transition_up.wav` converted to 128 kbps MP3; https://snd.dev/ (kit download: https://snd.dev/assets/sounds/SND01_sine.zip) | snd.dev terms of use — free for personal and corporate, commercial and non-commercial use; unmodified redistribution/sale and trademark use prohibited |
| `transition_down.mp3` | Hold-to-talk button release feedback (voice input stop) | SND01 "sine" kit by Yasuhiro Tsuchiya, snd.dev (Dentsu free UX sound library) — `transition_down.wav` converted to 128 kbps MP3; https://snd.dev/ (kit download: https://snd.dev/assets/sounds/SND01_sine.zip) | snd.dev terms of use — free for personal and corporate, commercial and non-commercial use; unmodified redistribution/sale and trademark use prohibited |
| `turn_page.mp3` | Page turn | pending | pending |
| `walk_in_sand.mp3` | Desert ambience, wired to the band/desert scene (#128) | pending | pending |
| `walk.mp3` | Footstep ambience loop | pending | pending |
| `whispering.mp3` | Crowd whisper ambience loop | pending | pending |
| `tornado_loop.mp3` | Tornado ambience and hold-to-spin loop, wired to the tornado scene (#128) | generated in-repo with ffmpeg (layered brown/pink/white noise, tremolo gusts, fade seams) | project-generated, no third-party rights |

Owner: PR author / #128 assignee. Update this table in the same PR that wires or confirms each asset.
