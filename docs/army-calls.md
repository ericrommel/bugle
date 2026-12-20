# Army calls: sources

The Army calls set plays short passages of real military bugle calls, each ending where a phrase ends. Every call is transcribed from an official score, never from memory, and its source is named in a code comment. Pitches were checked against the scans with a notehead detector; hollow half notes, which the detector cannot see, were checked by eye against the staff lines.

Notation follows the Bugle synth. Notes are written in C and sound in B-flat. Only natural notes of the bugle's harmonic series are used. Beats are quarter notes, and each call has its own tempo. Rests before the first note and after the last are not played. Fermatas are played at their written length, except the two holds noted below. The data and source comments live in [`src/core/army-calls.ts`](../src/core/army-calls.ts).

The army follows the voice language unless one is picked in Sounds: English plays US Army calls, Español plays Ejército de Tierra calls, Português (Brasil) plays Exército Brasileiro calls.

## Sources

| Army                | Document                                                                                                                                                                                   | Where the copy came from                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Exército Brasileiro | C 20-5 _Manual de Toques do Exército_, 1ª ed., 1998 (Portaria nº 086-EME, 11 Sep 1998). It replaces the joint FA-M-13 _Manual de Toques, Marchas e Hinos das Forças Armadas_ for the Army. | Scanned copy, read page by page                 |
| Ejército de Tierra  | RE7-001 _Reglamento de Empleo: Toques Militares_, MADOC, in force 3 April 2006                                                                                                             | Scanned copy, read page by page                 |
| US Army             | TC 1-19.10 _Army Ceremonial Music Performance_, 7 November 2024, Appendix A "Bugle Calls"                                                                                                  | Copy supplied by the maintainer, read by figure |

## Calls

| Army | Moment      | Call                   | Score                        | Passage                                  | Tempo                              | Length |
| ---- | ----------- | ---------------------- | ---------------------------- | ---------------------------------------- | ---------------------------------- | ------ |
| BR   | Start       | Alvorada               | C 20-5, FA-122.1, p. 23      | bar 1 + first note of bar 2 (1.2 s)      | ♩ = 80 (printed)                   | 3.45 s |
| BR   | Interval    | Instrução ou Exercício | C 20-5, FA-126, p. 24        | complete call                            | ♩. = 108 (printed M.M. 108 in 6/8) | 1.85 s |
| BR   | Break       | Rancho                 | C 20-5, FA-124, p. 23        | pickup to bar 2                          | ♩. = 108 (printed M.M. 108 in 6/8) | 2.22 s |
| BR   | Last minute | Revista do Recolher    | C 20-5, FA-135.1, p. 25      | pickup to bar 1                          | ♩ = 80 (printed)                   | 3.0 s  |
| BR   | Done        | Retirar                | C 20-5, FA-73, p. 15         | complete call                            | ♩ = 108 (printed)                  | 2.22 s |
| BR   | End of day  | Silêncio               | C 20-5, FA-131, p. 24        | bar 1                                    | ♩ = 50 (printed)                   | 3.6 s  |
| ES   | Start       | Diana                  | RE7-001, 2.2.f, p. 2-12      | bars 1-2                                 | ♩ = 120 (not printed)              | 2.0 s  |
| ES   | Interval    | Llamada                | RE7-001, 2.2.i, p. 2-17      | bars 1-2 + first note of bar 3           | ♩ = 120 (not printed)              | 3.5 s  |
| ES   | Break       | Fajina                 | RE7-001, 2.2.h, p. 2-15      | pickup to bar 2                          | ♩ = 120 (not printed)              | 2.0 s  |
| ES   | Last minute | Atención               | RE7-001, 2.2.c, p. 2-9       | complete call                            | ♩ = 120 (not printed)              | 1.25 s |
| ES   | Done        | Retreta                | RE7-001, 2.2.s, p. 2-31      | bars 1-2 + first note of bar 3           | ♩ = 120 (not printed)              | 2.5 s  |
| ES   | End of day  | Silencio               | RE7-001, 2.2.u, p. 2-34      | bars 1-2                                 | ♩ = 72 (not printed)               | 3.33 s |
| US   | Start       | Reveille               | TC 1-19.10, Fig. A-17, p. 85 | pickup + bars 1-2 + first note of bar 3  | ♩ = 152 (printed)                  | 1.97 s |
| US   | Interval    | Fatigue Call           | TC 1-19.10, Fig. A-19, p. 86 | bars 1-4                                 | ♩. = 100 in 3/8 (printed)          | 2.2 s  |
| US   | Break       | Mess Call              | TC 1-19.10, Fig. A-18, p. 86 | bars 1-4                                 | ♩ = 152 (printed)                  | 2.76 s |
| US   | Last minute | First Call             | TC 1-19.10, Fig. A-1, p. 81  | pickup + bars 1-4                        | ♩. = 96 in 3/8 (printed)           | 2.29 s |
| US   | Done        | Recall                 | TC 1-19.10, Fig. A-20, p. 86 | bars 1-2 + first note of bar 3           | ♩ = 132 (printed)                  | 2.05 s |
| US   | End of day  | Taps                   | TC 1-19.10, Fig. A-30, p. 89 | first phrase, fermata shortened to 2.4 s | ♩ = 50 (printed)                   | 3.6 s  |

Skip and progress alerts use Bugle's own Skip and Checkpoint calls in every army. End of day replaces Done only when **Play end-of-day call when the session finishes** is on.

## Notes on the readings

- **Shortened holds.** Alvorada ends on the C that opens bar 2, held 1.2 s instead of a full half note, so it does not stop on the high G. The first fermata of Taps is held 2.4 s.
- **First Call, bar 4.** Bar 4 ends with an eighth rest and the three-note pickup to the next phrase. The passage stops on the G before the rest, so it does not end on a pickup.
- **Fatigue Call, bar 2.** All five notes of bar 2 are G (eighth, triplet sixteenths, eighth), as the detector read them.
- **Rancho and Instrução tempo.** The scan shows "M.M. 108" in 6/8, but the note value of the mark is blurred. Both are played as dotted quarter = 108.
- **RE7-001 tempos.** RE7-001 prints no tempos. 120 is the regulation quick-march pace; Silencio is played slowly, at 72.
- **Longer passages.** Alvorada, Llamada, Revista do Recolher and the end-of-day calls run 3 to 3.6 s because their official tempo is slow or the phrase is long. They are not cut mid-phrase.
- **Meal call name.** C 20-5 names the meal call "Rancho", not "Avançar ao Rancho".
