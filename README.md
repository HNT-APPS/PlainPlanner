# Plain Planner

> **Work in progress.** Not yet released or listed in the Obsidian community plugins.

Po polsku: [README.pl.md](README.pl.md)

**Plain Planner is for you if you want to see at a glance what you have to do today, and to spread your tasks over the days of the week, the months and the whole year.**

It is not for you if you love rich interfaces, pretty calendars, emoji on everything and long descriptions, or if you like to plan every day down to the minute. Life is unpredictable, and a minute-by-minute schedule rarely survives until lunch. Plain Planner helps you decide what you want to do today, and when something does not get done, move it to another day.

It is built around three things:

1. **See clearly what is on today.** One note, one heading per day, a plain list of tasks.
2. **Manage it simply, as often as you like.** Move, change and delete tasks freely, and work out your own rules of the game.
3. **Combine the recurring with the one-off.** Things that come back every week, every month or once a year sit next to the ones you want to do just once.

After years of trying different methods, this is the only one that has given me a real sense of control over my responsibilities. That is why I built it.

## How it works

Plain Planner builds a plain-text plan for every day in a single note. It fills each day with tasks from your weekly, monthly and yearly routines, adds holidays and marks days off, then helps you decide what to do with the tasks you did not finish. There are no calendar views, colors or timelines. The interface and the note format are available in English and Polish.

## Installation

- **From Obsidian (recommended):** open **Settings → Community plugins → Browse**, search for **Plain Planner**, click **Install**, then **Enable**. You can also open the [plugin page](https://obsidian.md/plugins?id=plain-planner) directly. Obsidian keeps it up to date.
- **Manual:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/HNT-APPS/PlainPlanner/releases/latest), put them in `<your vault>/.obsidian/plugins/plain-planner/`, then enable **Plain Planner** in **Settings → Community plugins**. A manual install is the same as one from Obsidian, so it gets updates through **Check for updates** as well.

**Phones and tablets:** Plain Planner was made for the desktop, as I do not use Obsidian on a phone myself. It may work on mobile, but it has not been designed or tested for it. I will consider adapting it if users ask for it.

## Getting started

1. On first start the plugin asks for the name of your plan note and the language (English or Polish). It creates the note with a small command cheat sheet at the top. You can delete the cheat sheet.
2. **Fill in a month:** every day of the chosen month, with holidays, days off, yearly tasks and the NO DATE block.
3. **Write in your plans for this month.** Under each day's heading, add what you mean to do that day, such as a dentist appointment on 12.12. Things without a set day go to the NO DATE block.
4. **Next, it depends on whether you already know your routines:**
   - **You know them.** Write down everything that repeats in your life. Run **Create a routine** and pick the weekly, monthly or yearly routine, or the holidays file. The file is created in a `ROUTINES` folder next to your plan, with an example at the bottom. Write your tasks above the `---` line. Then run **Fill in routines** to add the weekly and monthly tasks to the chosen month (from today in the current month), and run it again after every change to those routines. Yearly tasks and holidays reach the plan with **Fill in the year**.
   - **You are still working them out.** Go straight to **Fill in the year**: it writes out the remaining months of the year (in December, the whole next year), so you can already give the months the things you want to do this year, such as planning the holidays or booking flights and a hotel. Add your routines later, once you know them.
5. **Start the day** (also runs when Obsidian starts and when the date changes): unticks the monthly routine in a new month and the yearly one in a new year, and reminds you when the current month has no routines filled in yet. At startup it also opens **Review past days**, where you decide what to do with the tasks you did not finish (you can turn that off in the settings).

**How to use it day to day.** You run the current month: its tasks are set out day by day, and you manage them by ticking them off, moving them and changing them. The months ahead work differently. Whenever you realise something will need doing in the future and you roughly know when (or when you want to be reminded, to settle the details later), drop it into the NO DATE block of that month. That is why filling in the year is worth it: all the months are at hand, with their holidays already marked. When such a month comes, you look through what was planned for it and what was left over from the month before (**Review past days** helps with that), and decide what you will do and when, and what you move further on. That decision cannot be automated well, so it stays in your hands.

Nothing is written into your plan without a command: you decide when a month or its routines are filled in. **Undo the last fill-in** takes back the last command.

## The plan note

One note holds the whole plan, month by month:

```markdown
## **DECEMBER 2026**
### 01.12 TUESDAY
- [ ] Pay the rent
laundry
### 02.12 WEDNESDAY
work #work
### NO DATE
- [ ] Plan the holidays
```

It is ordinary Markdown: add, move and delete lines as you like. Tasks from the monthly and yearly routines end with a hidden comment, so ticking one in the plan ticks it in the routine too. Text above the plan, or below it under your own `#` or `##` heading, is left alone.

## Routines

**Weekly:** tasks under a weekday heading, one per line. They are added to every such day.

```markdown
## MONDAY
laundry
work #work
```

Lines with your work tag (set in the settings) are skipped on days off.

**Monthly:** one task per line, with the day of the month. Day 31 goes to the last day of a shorter month. A task already ticked this month is not added again.

```markdown
- [ ] 10 Pay the rent
- [ ] 28 Pay the phone bill
```

**Yearly:** tasks under a month heading. With a `DD.MM` date they go to that day, without one to the month's NO DATE block.

```markdown
## MARCH
- [ ] 15.03 Car inspection
- [ ] Plan the holidays
```

Routine files may be written in English or Polish, whatever the language of your plan.

## Every other week

A line in the weekly routine can repeat every few weeks instead of every week. Start it with `every 2 from` (`co 2 od`) and a date with the year:

```markdown
## FRIDAY
laundry
every 2 from 04.12.2026 vacuuming
```

Vacuuming lands on every second Friday, counted from the first Friday on or after that date (4.12, 18.12, 1.01, …), and never before it. Any number of weeks works in place of 2. To move the rhythm by a week, change the date and run **Fill in routines**.

## Switching a line off

Routine files and the holidays file skip Obsidian comments (`%% … %%`). To pause a task or an entry without deleting it, put the cursor on its line (or select several lines) and press **Ctrl+/** (**Cmd+/** on a Mac), Obsidian's "Toggle comment". Press it again to switch the line back on.

- A weekly or monthly line switched off leaves the plan from today once you run **Fill in routines**.
- A yearly task or a holiday switched off is not added to months filled in later. Entries already in the plan stay until you delete them.

## Holidays file

The plugin comes empty: you write your own routines and holidays. Create the holidays file with the command **Create a routine** → **Holidays and days off**, then run **Fill in the year**. One entry per line:

| Entry | Meaning |
|---|---|
| `24.12 Christmas Eve` | every year on that day |
| `11.07.2027 Anna's wedding` | only in that year |
| `01.08-14.08 Holiday leave #dayoff` | a range of days |
| `EASTER-2 Good Friday` | days from Easter (`ADVENT` = first Sunday of Advent) |
| `LAST SUNDAY 03 Clocks go forward` | the last Sunday of March |
| `4 THURSDAY 11 Thanksgiving` | the fourth Thursday of November |
| `SUNDAY BEFORE 24.12-7 …` | the last Sunday before 24.12, minus 7 days |
| `- [ ] 20.12 Buy presents` | a task to tick off instead of information |

`#dayoff` (`#wolne`) marks a day off: its heading gets "- DAY OFF" and lines with your work tag are skipped on it. Polish keywords work as well (`WIELKANOC`, `ADWENT`, `OSTATNIA NIEDZIELA 03`, `2 NIEDZIELA 05`, `NIEDZIELA PRZED 24.12`).

### Preset: Poland, Catholic holidays

A ready file for Polish users: public holidays and days off, Catholic feasts (`#nakazane` is just a tag for holy days of obligation, the plugin does not treat it in any special way), other popular days, shopping Sundays and examples of birthdays, a holiday leave and preparation tasks. Copy it into your holidays file, replace the examples with your own and run **Fill in the year**. Presets for other countries are not planned, but the same entries work for any calendar.

<details>
<summary>ŚWIĘTA.md</summary>

```markdown
## STAŁE
01.01 Świętej Bożej Rodzicielki, Nowy Rok #wolne #nakazane
06.01 Objawienie Pańskie (Trzech Króli) #wolne #nakazane
02.02 Ofiarowanie Pańskie (Matki Bożej Gromnicznej)
01.05 Święto Pracy, św. Józefa Robotnika #wolne
03.05 NMP Królowej Polski, Święto Konstytucji 3 Maja #wolne
15.08 Wniebowzięcie NMP #wolne #nakazane
01.11 Wszystkich Świętych #wolne #nakazane
02.11 Dzień Zaduszny
11.11 Narodowe Święto Niepodległości #wolne
08.12 Niepokalane Poczęcie NMP (uroczystość)
24.12 Wigilia Bożego Narodzenia #wolne
25.12 Boże Narodzenie #wolne #nakazane
26.12 Drugi dzień Bożego Narodzenia #wolne

## RUCHOME
WIELKANOC-46 Środa Popielcowa (post ścisły)
WIELKANOC-7 Niedziela Palmowa
WIELKANOC-3 Wielki Czwartek
WIELKANOC-2 Wielki Piątek (post ścisły)
WIELKANOC-1 Wielka Sobota
WIELKANOC Zmartwychwstanie Pańskie, Wielkanoc #wolne #nakazane
WIELKANOC+1 Poniedziałek Wielkanocny #wolne
WIELKANOC+42 Wniebowstąpienie Pańskie #nakazane
WIELKANOC+49 Zesłanie Ducha Świętego #wolne #nakazane
WIELKANOC+60 Boże Ciało #wolne #nakazane
ADWENT-7 Jezusa Chrystusa Króla Wszechświata
ADWENT I Niedziela Adwentu
WIELKANOC-52 Tłusty Czwartek
WIELKANOC+7 Niedziela Miłosierdzia Bożego
WIELKANOC+56 Najświętszej Trójcy

## INNE
21.01 Dzień Babci
22.01 Dzień Dziadka
14.02 Walentynki
08.03 Dzień Kobiet
26.05 Dzień Matki
01.06 Dzień Dziecka
23.06 Dzień Ojca
30.11 Andrzejki
06.12 Mikołajki
OSTATNIA NIEDZIELA 03 Zmiana czasu na letni
OSTATNIA NIEDZIELA 10 Zmiana czasu na zimowy

## NIEDZIELE HANDLOWE
OSTATNIA NIEDZIELA 01 Niedziela handlowa
WIELKANOC-7 Niedziela handlowa
OSTATNIA NIEDZIELA 04 Niedziela handlowa
OSTATNIA NIEDZIELA 06 Niedziela handlowa
OSTATNIA NIEDZIELA 08 Niedziela handlowa
NIEDZIELA PRZED 24.12-14 Niedziela handlowa
NIEDZIELA PRZED 24.12-7 Niedziela handlowa
NIEDZIELA PRZED 24.12 Niedziela handlowa
%% W 2038 r. ostatnia niedziela kwietnia to Wielkanoc: niedziela handlowa wypada wtedy tydzień wcześniej, razem z Palmową. Wpis z 25.04.2038 usuń z planu. %%

## URODZINY I ROCZNICE
12.03 Urodziny Anny
05.09 Urodziny Piotra
14.06 Rocznica ślubu

## URLOPY (z rokiem, żeby nie powtarzały się co roku)
03.08.2027-14.08.2027 Urlop #wolne

## PRZYGOTOWANIA
- [ ] 25.12-24 Zaplanuj wyjazd na święta, kup prezenty
- [ ] WIELKANOC-4 Zakupy na Wielkanoc
- [ ] 01.11-3 Znicze i kwiaty na groby
- [ ] 12.03-3 Kup prezent dla Anny
- [ ] 05.09-3 Kup prezent dla Piotra
- [ ] 14.06-7 Rocznica ślubu: prezent, rezerwacja
- [ ] 06.12-5 Prezenty na Mikołajki
- [ ] 26.05-3 Prezent na Dzień Matki
```

</details>

## Tips

Managing a plan in a text editor is quicker with a few Obsidian settings: hotkeys for **Delete paragraph**, **Move line up** and **Move line down**, **Show line number**, and **Readable line length** turned off so the plan uses the full width. Set them up however suits you.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, follow [SECURITY.md](SECURITY.md).

## License

Copyright (C) 2026 HNT Apps

Plain Planner is free software: you can redistribute it and/or modify it under the terms of the [GNU General Public License v3.0](LICENSE) as published by the Free Software Foundation. Any modified version you distribute must also be released under the GPL-3.0 with its source code.

## Name and forks

"Plain Planner" and "HNT Apps" are names used by the author of this project. Forks are welcome under the license, but please publish them under your own name and make it clear that they are not the official plugin.
