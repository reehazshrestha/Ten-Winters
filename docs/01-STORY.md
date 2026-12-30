# Story: 十冬 The Closed Gate

## Premise
Shirakabe castle, a mountain hold. Ten winters ago a fever swept the lower town. Lord Hoshino, dying and afraid, ordered the gate shut with his own townspeople outside, in a blizzard. General Onikage Masatora swore to hold it. Before dawn the lord recovered his senses, wrote a letter lifting the order, and died. The letter was never delivered.

Ren Kurose was twelve and outside the gate. His mother did not survive the night. Now twenty-two, he climbs the castle roofs to reach the man who held it shut.

## Characters
| Name | Role | Who they are | Wants |
|---|---|---|---|
| Ren Kurose | Player, young man of 22 | Self-taught swordsman, quiet, stubborn. Red cord memory from childhood. | A name to blame |
| Jinpachi | Boss 1, gatekeeper | Heavy, drinks, barred the gate himself. Kept Ren's mother's red cord. | To be punished |
| Kagemaru | Boss 2, masked captain | Was shut outside too, climbed back in, found the letter and hid it. | To never face what hiding it cost |
| Onikage Masatora | Boss 3, general | Horned helm. Has kept the oath ten years because without it he is only the man who did this. | To be right |
| Lord Hoshino | Voice only | Dead lord, heard in the letter. | |

## Theme
A promise kept after its reason is gone. Each boss is one answer to guilt: drown it, hide it, double down. Ren is offered the same choice at the end.

## Writing approach
Taken from how sword and souls-like games tell a story, without borrowing their words or characters:
- **Short lines with something unsaid.** No one explains the plot to someone who already knows it.
- **One object carries the past.** The mother's red cord passes from Jinpachi's wrist to Ren; the letter passes from Kagemaru's coat to Masatora's hands.
- **Reveal in layers.** Who barred the gate, who swore the oath, who hid the release.
- **Every enemy has a case.** Kagemaru was outside too and chose to survive; Masatora kept his word.
- **The ending asks the player.** Ending the general makes Ren the next keeper of a shut gate.

The dialogue itself, with the acting direction for each line, is in `dialogue.json`.

## Flow (30 to 40 minutes)
| Step | Content |
|---|---|
| 1 | C00 prologue |
| 2 | C01, Boss 1: Jinpachi (teaches guard, deflect, deathblow) |
| 3 | C02 |
| 4 | C03, Boss 2: Kagemaru (teaches perilous attacks) |
| 5 | C04, the letter |
| 6 | C05, Boss 3: Masatora, two phases, C06 between |
| 7 | C07 choice, ending C08A or C08B |

Each fight has its own place, built from `tools/blender/sets.py`: the shut gate (Jinpachi; it opens when he falls), the bamboo way with its torii (Kagemaru), and the foot of the keep (Masatora). The three stand on one road with a gate between each, walked on foot with the sword sheathed. Both endings stay where the last duel was fought. Progress saves in `localStorage` after each boss.

## Rules for new writing
Short spoken sentences. No modern slang. Original names and lines only: no Sekiro characters, places or phrases.
