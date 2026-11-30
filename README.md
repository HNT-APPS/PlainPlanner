# Plain Planner

> **Work in progress.** Not yet released or listed in the Obsidian community plugins.

Plain Planner builds a plain-text plan for every day in a single note. It fills each day with tasks from your weekly, monthly and yearly routines, adds holidays and marks days off, then helps you decide what to do with the tasks you did not finish.

There are no calendar views, colors or timelines: just a simple, step-by-step list of what to do today.

The interface and the note format will be available in English and Polish.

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

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, follow [SECURITY.md](SECURITY.md).

## License

Copyright (C) 2026 HNT Apps

Plain Planner is free software: you can redistribute it and/or modify it under the terms of the [GNU General Public License v3.0](LICENSE) as published by the Free Software Foundation. Any modified version you distribute must also be released under the GPL-3.0 with its source code.

## Name and forks

"Plain Planner" and "HNT Apps" are names used by the author of this project. Forks are welcome under the license, but please publish them under your own name and make it clear that they are not the official plugin.
