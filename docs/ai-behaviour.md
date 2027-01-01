# How the dinosaurs and the second dad behave

These are the rules the code in `src/game/ai/` follows. The numbers are at the top of each file: `HABITS` in
`dinos.js`, `BUDDY` in `buddy.js`, `TASTE` in `cards.js`. `npm run test:ai` checks the most important rules.

## A run, step by step

1. **Streets between flags.** Gangs wait on the way, and small packs come at the dads from outside.
2. **Raising a flag.** A wave presses in from the raid directions. The flag stands still while a dinosaur is in the ring.
3. **The last flag.** The boss is already standing on it. The flag cannot be finished before the boss is beaten,
   and ordinary dinosaurs keep coming.
4. **The escape.** Everyone is awake and chases the dads to the minivan.

## All dinosaurs

- They go for the nearest dad who is on his feet, but split up when too many are after the same one. A dad who is down is left alone.
- They walk straight at him if nothing is in between, otherwise around the walls. A closed barricade stops them.
- Big ones do not make way for small ones.
- One that has walked for a second without getting anywhere forgets its habits for a moment and takes the plain way, a few
  cells at a time. This is what gets it away from a corner, a prop or a patch of mud.
- One that is shut off behind a barricade stands there until a way opens. It is only moved when both dads are more than
  30 m away, so nobody sees a jump.
- They only line up behind each other near a dad. Further off, and behind one who sleeps or stands still, they step
  around instead, and the careful kinds walk around the edge of mud the same way.
- In a raised flag's safe zone they walk at half speed.

## Who does what

| Dinosaur | In one line | How it comes | How it fights |
|---|---|---|---|
| Compy, the intern | Brave in a crowd, unsure alone | Fans out in the open. With fewer than two friends around it stops for a moment before it dares. | Bites. During a flag wave every sixth one runs to the middle of the ring to hold up the flag. |
| Raptor, the office worker | Never from the front if there is another way | From the side, sooner at a dad who is looking the other way. Straight on in a narrow street. | Bites, then steps back and lets an intern go first. |
| Pachy, the salesman | Needs a run-up | Walks up until the lane is clear | Marks a lane, lowers his head and charges. Steps back for the next run-up. Sees stars when he hits a wall. |
| Dilo, the art director | Throws from behind the others | Stops as soon as it can see a dad | Throws paint, sidesteps between two throws, backs off when a dad comes close. Makes room before a throw when a dad walks at it, for 2 seconds at most; cornered, it throws at once. |
| Kevin on his coffee break (bomber) | Lets the others keep the dads busy | Waits at a distance until three others are closer, at most 3 seconds, then runs. Prefers the dad with more trouble. | Blinks faster and faster, then blows up, together with the dinosaurs around him. |
| Parasaur, management (caller) | Calls for more people | Stays far away | Its call makes the others faster and brings three compies. Leaves in a hurry when a dad comes over. |
| Regional manager (golden elite) | Too important for tricks | Walks straight up to a dad | Hits hard, never steps back. |

## Bosses

Every boss guards the last flag:

- It sleeps there until the other flags are up, and gets up when a dad comes near.
- It follows the dads up to 11 m from the ring. When they go further away, it walks back to its flag.
- Shooting at it from far away does not work for free: for 4 seconds after a hit it comes up to 22 m out.
- When it swings (red circle), compies and raptors jump out of the way. That is also a warning for the player.
- Spino and Theri's big moves cover so much ground that compies and raptors also get off those red marks.

| Boss | Map | Its own habit |
|---|---|---|
| Gary | Trout Lake | Slow and straight on, through everything, hazards too. |
| Linda | Kitsilano | Hits, steps back to complain, and comes again from the other side. Prefers the weaker dad. Walks around hazards. |
| Doug | Gastown | Armoured: lumbers up to a dad who is far off, and slows right down once his tail reaches. Walks into hazards. His big moves are tail swings; only an opening gets full damage through. |
| Spino | Granville Island | Straight at the dads. A charge that ends against a wall leaves him wide open. |
| Theri | Stanley Park | Slow, long claws. Wide open while they are stuck in the ground after a slam. |
| Kevin | Chinatown | Too much coffee: a short sprint every 9 seconds. Calls votes, see below. |
| Ms. Rex | Downtown | Goes for whoever stands in her flag ring. |

**Kevin's vote, "All in favour?"** About 4 seconds after he wakes up, and again 10 seconds after each vote, he calls one
as soon as a dad is within 13 m and in plain sight. He stands still for up to 2.8 seconds, glows gold and takes 60% more
damage.

- **Motion denied:** the dads take off 24% of his full health in that time. He is dazed for 1.6 seconds.
- **Motion carried:** they do not. Six interns come running, and every dinosaur within 12 m is faster for 4 seconds.

The numbers are in `VOTE` in `src/game/combat.js`, not in `src/game/ai/`.

## Places

| Place | What changes |
|---|---|
| Open ground | Compies fan out, raptors come from the side. |
| Narrow streets and alleys | No room to go around: they come as a stream. Nobody waits or steps back for a run-up, so that the street is never blocked. |
| Gang camps | A gang notices a dad it can see at 18 m, or hears him at 9 m even around a corner. It does not wake up behind a closed barricade. While it has noticed nobody it strolls around its spot, stops and looks around. Woken, each one stops and turns to the dad for about half a second before it runs, from the leader outwards. The leader is the first raptor or pachy. When the leader falls, the compies of the gang run away for a second. |
| Flag ring | Some compies go for the flag itself. |
| Safe zone | Spitters and callers wait outside while a dad rests in it. The others come in at half speed. |
| Hazards | Raptors, spitters, callers and Linda see one that is about to go off and walk around it, and around deep mud. Compies, pachys, bombers and the other bosses run right in, so the dads can lure them. |
| The escape | Nobody hesitates any more. Raptors run ahead on the way to the minivan to cut the dads off. |

What each map brings out most: the wide ground of Trout Lake and Kits Beach is for fans and raptors from the side; the
Granville corridor, the Chinatown alley and night market and the Museum Pier are for streams and charges.

## The second dad

He fights beside the player and is driven by the same three things a player has: a direction, dash and ability. For
co-op, a second player fills `partner.input` instead.

What he does, most important first:

1. **Red marks.** He walks out of any red circle or lane, and dashes if walking is too slow. He never walks into one, also not one that stays on the ground after the strike. A line left lying between him and the other dad he crosses with a dash. He needs about a third of a second to notice, like a person.
   - **Split up** (one circle each): each circle only hurts the other dad, so he ignores his own and gets away from the player.
   - **Stand together** (one shared circle): when it is on the player he runs into it, when it is on him he stands still so the player can reach him.
2. **The other dad is down.** He goes to him and stays next to him until he is up. Dinosaurs close to the fallen dad are shot first.
3. **His place.** About 2.4 m beside the player, at a right angle to where the dinosaurs come from, so both have a free line. In a narrow street he walks behind. With little health he stays on the far side of the player.
4. **Elbow room.** He steps away from dinosaurs that come too close, but never more than 5 m from the player.

- **Shooting:** the player aims with the mouse, the second dad aims by himself. A boss who stands open comes before small ones; against armour he keeps his ability for that moment. He looks all around, picks a target within his weapon's range, turns towards it and fires once it is inside his weapon's cone, so somebody behind him is not hit at once. The nearest dinosaur comes first, dangerous kinds count as nearer. Dinosaurs within 3 m of the other dad come before others, and he does not waste shots on the small one the player is already shooting.
- **Dash:** to get out of a red mark, or to catch up when he is more than 7 m behind.
- **Ability:** Alex uses the Leaf Blower when about four dinosaurs are close, bombers and pachys count double. Murat throws the Ice Cooler when it catches at least five. Both also use it when a boss is close.
- **Keeping up:** he walks 12 to 30% faster when he falls behind. Around corners and through gaps he follows the player's own footsteps. If he is still lost, he is put back next to the player.
- **Art Gallery (wave mode, `hold.js`):** he holds his own side (east beside Alex, west beside Murat). When his side is quiet he takes Georgia Street, and crosses to the player's side only if five or more are pressing there, a barricade is down or the player is below half health; he is back as soon as his own side is attacked. With only a few stragglers left he goes after them. Between waves he repairs his own side first, then the others, and is at his post when the next wave starts. A player who is down comes before all of it.
- **Barricades:** a dinosaur with no way to a dad goes to the nearest standing section on its own street and breaks it (a bomber blows up against it). Spitters and callers that can reach a dad over the top stay back and do their usual thing.
- **Flags:** he stands inside the ring too. During Overtime he holds that ring even when the player steps out for a moment. Only the player raises flags, opens stashes, does side jobs and picks things up.
- **Escape:** he runs beside the player and turns his gun to whoever is after them, also backwards while he runs.
- **Cards:** at every level-up he draws three cards like the player and takes one himself. He likes damage, faster shots and health, gets one extra weapon early, and works towards evolutions. At level 5 he takes Grill Master (Alex) or Ice Fisher (Murat).
