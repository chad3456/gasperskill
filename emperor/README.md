# Emperor (सम्राट)

A strategy board game of Indian politics and mythology for 3 to 5 players, built from
[`dissect/strategy-game.md`](../dissect/strategy-game.md). Open `index.html` in a browser. Play
against bots or pass one screen around the table. There is nothing to install or build.

It is satire for adults. No real politician or party is a character, and both camps are mocked.

## The idea

You are secretly a **Bhakt** or a **Sickular**. Each round one player, the Rebel, puts a real policy
question to the table. Everyone votes behind a mask, and the winning answer drags the Republic
towards one camp. Then you campaign for provinces.

- If the Republic survives, the most seats wins, honesty is rewarded and lying is punished.
- If it falls to one camp, only that camp can win, and the crown rewards the liar.

## How your notes became rules

| In `strategy-game.md` | In the game |
| --- | --- |
| A rebel picks a policy topic each round | The Rebel chooses one of three topics and calls the verdict |
| Finance, human rights, constitution, food, security, religion, caste, protocol | Eight suits, which are also the eight provinces on the board |
| Yes and no, each with consequences, plus a real figure | Each answer pays, moves the Republic and triggers a law. The fact, source and date follow the vote |
| Two camps, four characters each | Eight masks. Everyone holds all eight, and each is worn once |
| "Each is needed for the other to triumph, but causes its loss" | Karma. The two endings reward opposite behaviour |
| Voters, majorities, gerrymandering, volatile areas, I Owe You | Crowds, locked seats, gerrymander, burning seats, I Owe You |
| Conspiracy and Headline cards | 24 conspiracies and 13 headlines, all newly written |

New here: the Throne, which you can only march into, and the dice hall, where you gamble a supporter
on six cowries and may switch to loaded dice.

## Print it

`print/` holds a full A4 kit: rulebook, cards and tokens, board and mats, and the board as one A2 sheet.
Print the cards double-sided at 100% size, flipping on the long edge. After changing a card or a rule
number, rebuild the PDFs with `node emperor/print/build.js` (needs Playwright). The build stops with an
error if any card text runs over its rim. Rules text in the rulebook is written by hand in `build.js`.

## Files

| File | What it holds |
| --- | --- |
| `cards.js` | Every word and number on a card. Edit this to change content |
| `engine.js` | The rules and the bots, with no drawing |
| `art.js` | The board, cards and characters, drawn as SVG |
| `ui.js`, `style.css`, `index.html` | The table |

Test the rules with `node tests/test_emperor.js`.

## The figures

The 24 policy cards carry real figures checked in December 2026 from official releases and press
reports. They will age. Each card shows its source and date, so check them before you quote one.
