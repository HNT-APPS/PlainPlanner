# Plain Planner

> **Prace w toku.** Wtyczka nie jest jeszcze wydana ani dostępna w katalogu wtyczek Obsidiana.

English: [README.md](README.md)

**Plain Planner jest dla Ciebie, jeśli chcesz jasno widzieć, co masz dziś do zrobienia, i rozkładać zadania na dni tygodnia, miesiące, a nawet cały rok.**

Nie jest dla Ciebie, jeśli lubisz rozbudowane interfejsy, ładne kalendarzyki, emotikony przy wszystkim i długie opisy albo planujesz każdy dzień co do minuty. Życie jest nieprzewidywalne, a plan rozpisany co do minuty rzadko dotrwa do obiadu. Plain Planner pomaga ustalić, co chcesz dziś zrobić, a gdy się nie uda, przełożyć to na inny dzień.

Opiera się na trzech rzeczach:

1. **Jasno widzieć, co jest dziś do zrobienia.** Jedna notatka, jeden nagłówek na dzień, zwykła lista zadań.
2. **Prosto tym zarządzać, tyle razy, ile chcesz.** Przenoś, zmieniaj i usuwaj zadania bez ograniczeń, wypracuj własne reguły gry.
3. **Łączyć to, co powtarzalne, z tym, co jednorazowe.** Sprawy, które wracają co tydzień, co miesiąc albo raz w roku, stoją obok tych, które chcesz zrobić tylko raz.

Po latach prób z różnymi metodami tylko ta daje mi prawdziwe poczucie kontroli nad obowiązkami. Dlatego ją zbudowałem.

## Jak to działa

Plain Planner tworzy w jednej notatce zwykły, tekstowy plan na każdy dzień. Wypełnia dni zadaniami z rutyn tygodniowej, miesięcznej i rocznej, dopisuje święta i oznacza dni wolne, a potem pomaga zdecydować, co zrobić z zadaniami, których nie udało się wykonać. Nie ma tu widoków kalendarza, kolorów ani osi czasu. Interfejs i format notatki są po polsku i po angielsku.

## Instalacja

- **Z Obsidiana (zalecane):** otwórz **Ustawienia → Wtyczki społeczności → Przeglądaj** (Community plugins → Browse), wyszukaj **Plain Planner**, kliknij **Zainstaluj**, a potem **Włącz**. Możesz też od razu otworzyć [stronę wtyczki](https://obsidian.md/plugins?id=plain-planner). Obsidian będzie ją aktualizować.
- **Ręcznie:** pobierz `main.js`, `manifest.json` i `styles.css` z [najnowszego wydania](https://github.com/HNT-APPS/PlainPlanner/releases/latest), umieść je w `<twój vault>/.obsidian/plugins/plain-planner/`, a potem włącz **Plain Planner** w **Ustawienia → Wtyczki społeczności** (Community plugins). Instalacja ręczna niczym nie różni się od tej z Obsidiana, więc też dostaje aktualizacje przez **Sprawdź aktualizacje**.

**Telefony i tablety:** Plain Planner powstał z myślą o komputerze, bo sam nie korzystam z Obsidiana na telefonie. Może działać na urządzeniach mobilnych, ale nie był do nich projektowany ani na nich testowany. Dostosowanie do telefonu przemyślę, jeśli pojawią się takie prośby.

## Pierwsze kroki

1. Przy pierwszym uruchomieniu wtyczka pyta o nazwę notatki z planem i język (polski lub angielski). Tworzy notatkę z małą ściągą komend na górze. Ściągę możesz usunąć.
2. **Rozpisz miesiąc:** wszystkie dni wybranego miesiąca ze świętami, dniami wolnymi, zadaniami z rutyny rocznej i blokiem BEZ DATY.
3. **Wpisz swoje plany na ten miesiąc.** Pod nagłówkiem dnia dopisz, co zamierzasz wtedy zrobić, np. wizytę u dentysty 12.12. Sprawy bez konkretnego dnia wpisz do bloku BEZ DATY.
4. **Dalej to zależy od tego, czy znasz już swoje rutyny:**
   - **Znasz je.** Wpisz do rutyn wszystko, co w Twoim życiu się powtarza. Uruchom **Utwórz rutynę** i wybierz rutynę tygodniową, miesięczną, roczną albo plik świąt. Plik powstaje w folderze `RUTYNY` obok planu, z przykładem na dole. Zadania wpisuj nad linią `---`. Potem uruchom **Rozpisz rutyny**, żeby dodać zadania tygodniowe i miesięczne do wybranego miesiąca (w bieżącym od dziś), i uruchamiaj ją po każdej zmianie w tych rutynach. Zadania z rutyny rocznej i święta trafią do planu przez **Rozpisz rok**.
   - **Dopiero je określasz.** Przejdź od razu do **Rozpisz rok**: wtyczka rozpisze pozostałe miesiące roku (w grudniu cały następny rok), więc już teraz możesz przydzielać im to, co chcesz zrobić w tym roku, np. zaplanować wakacje albo zarezerwować loty i hotel. Rutyny dopiszesz później, gdy je poznasz.
5. **Rozpocznij dzień** (uruchamia się też przy starcie Obsidiana i po zmianie daty): w nowym miesiącu odznacza rutynę miesięczną, w nowym roku roczną i przypomina, jeśli bieżący miesiąc nie ma jeszcze rozpisanych rutyn. Przy starcie otwiera też **Przegląd zaległych dni**, w którym decydujesz, co zrobić z niewykonanymi zadaniami (można to wyłączyć w ustawieniach).

**Jak z tego korzystać na co dzień.** Na bieżąco prowadzisz aktualny miesiąc: zadania są w nim rozpisane na konkretne dni, a Ty nimi zarządzasz, czyli odhaczasz, przenosisz i zmieniasz. Kolejne miesiące służą do czegoś innego. Gdy uświadomisz sobie, że coś trzeba będzie zrobić w przyszłości, i mniej więcej wiesz kiedy (albo kiedy chcesz sobie o tym przypomnieć, żeby później ustalić szczegóły), wrzuć to do bloku BEZ DATY tamtego miesiąca. Dlatego warto rozpisać rok: masz pod ręką wszystkie miesiące i od razu widzisz w nich święta. Gdy taki miesiąc nadejdzie, przeglądasz, co było na niego zaplanowane i co zostało niewykonane z poprzedniego (pomaga w tym **Przegląd zaległych dni**), i decydujesz, co zrobisz i kiedy, a co przesuniesz dalej. Tej decyzji nie da się dobrze zautomatyzować, dlatego zostaje w Twoich rękach.

Nic nie trafia do planu bez komendy: to Ty decydujesz, kiedy rozpisać miesiąc i jego rutyny. **Cofnij ostatnie rozpisanie** wycofuje ostatnią komendę.

## Notatka z planem

Jedna notatka mieści cały plan, miesiąc po miesiącu:

```markdown
## **GRUDZIEŃ 2026**
### 01.12 WTOREK
- [ ] Zapłać czynsz
pranie
### 02.12 ŚRODA
praca #praca
### BEZ DATY
- [ ] Zaplanuj wakacje
```

To zwykły Markdown: dopisuj, przenoś i usuwaj linie, jak chcesz. Zadania z rutyny miesięcznej i rocznej kończą się ukrytym komentarzem, dzięki czemu odhaczenie zadania w planie odhacza je też w rutynie. Tekst nad planem albo pod nim, pod własnym nagłówkiem `#` lub `##`, zostaje nietknięty.

## Rutyny

**Tygodniowa:** zadania pod nagłówkiem dnia tygodnia, jedno w linii. Trafiają do każdego takiego dnia.

```markdown
## PONIEDZIAŁEK
pranie
praca #praca
```

Linie z tagiem pracy (ustawisz go w ustawieniach) są pomijane w dni wolne.

**Miesięczna:** jedno zadanie w linii, z dniem miesiąca. Dzień 31 w krótszym miesiącu trafia na jego ostatni dzień. Zadanie odhaczone już w tym miesiącu nie jest dodawane drugi raz.

```markdown
- [ ] 10 Zapłać czynsz
- [ ] 28 Zapłać za telefon
```

**Roczna:** zadania pod nagłówkiem miesiąca. Z datą `DD.MM` trafiają na ten dzień, bez daty do bloku BEZ DATY tego miesiąca.

```markdown
## MARZEC
- [ ] 15.03 Przegląd samochodu
- [ ] Zaplanuj wakacje
```

Pliki rutyn można pisać po polsku albo po angielsku, niezależnie od języka planu.

## Co drugi tydzień

Linia w rutynie tygodniowej może się powtarzać co kilka tygodni zamiast co tydzień. Zacznij ją od `co 2 od` i daty z rokiem:

```markdown
## PIĄTEK
pranie
co 2 od 04.12.2026 odkurzanie
```

Odkurzanie trafi na co drugi piątek, licząc od pierwszego piątku od tej daty (4.12, 18.12, 1.01, …), i nigdy przed nią. Zamiast 2 może być dowolna liczba tygodni. Żeby przesunąć rytm o tydzień, zmień datę i uruchom **Rozpisz rutyny**.

## Wyłączanie linii

Pliki rutyn i plik świąt pomijają komentarze Obsidiana (`%% … %%`). Żeby wstrzymać zadanie albo wpis bez usuwania, ustaw kursor w jego linii (albo zaznacz kilka linii) i naciśnij **Ctrl+/** (**Cmd+/** na Macu), czyli polecenie Obsidiana „Przełącz komentarz”. Ponowne naciśnięcie włącza linię z powrotem.

- Wyłączona linia tygodniowa lub miesięczna znika z planu od dziś po uruchomieniu **Rozpisz rutyny**.
- Wyłączone zadanie roczne albo święto nie trafia do miesięcy rozpisywanych później. Wpisy, które już są w planie, zostają, dopóki ich nie usuniesz.

## Plik świąt

Wtyczka jest pusta: rutyny i święta wpisujesz samodzielnie. Plik świąt utworzysz komendą **Utwórz rutynę** → **Święta i dni wolne**, a potem uruchom **Rozpisz rok**. Jeden wpis w linii:

| Wpis | Znaczenie |
|---|---|
| `24.12 Wigilia` | co roku tego dnia |
| `11.07.2027 Wesele Ani` | tylko w tym roku |
| `01.08-14.08 Urlop #wolne` | zakres dni |
| `WIELKANOC-2 Wielki Piątek` | dni od Wielkanocy (`ADWENT` = pierwsza niedziela Adwentu) |
| `OSTATNIA NIEDZIELA 03 Zmiana czasu na letni` | ostatnia niedziela marca |
| `2 NIEDZIELA 05 …` | druga niedziela maja |
| `NIEDZIELA PRZED 24.12-7 …` | ostatnia niedziela przed 24.12, minus 7 dni |
| `- [ ] 20.12 Kup prezenty` | zadanie do odhaczenia zamiast informacji |

`#wolne` (`#dayoff`) oznacza dzień wolny: jego nagłówek dostaje „- WOLNE”, a linie z tagiem pracy są w nim pomijane. Działają też angielskie słowa kluczowe (`EASTER`, `ADVENT`, `LAST SUNDAY 03`, `2 SUNDAY 05`, `SUNDAY BEFORE 24.12`).

### Gotowy zestaw: Polska, święta katolickie

Gotowy plik dla polskich użytkowników: święta państwowe i dni wolne, święta katolickie (`#nakazane` to tylko tag dla świąt nakazanych, wtyczka nie traktuje go w szczególny sposób), inne popularne dni, niedziele handlowe oraz przykładowe urodziny, urlop i przygotowania. Skopiuj go do swojego pliku świąt, zamień przykłady na własne i uruchom **Rozpisz rok**. Zestawów dla innych krajów nie planuję, ale ten sam zapis działa dla każdego kalendarza.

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

## Wskazówki

Plan w edytorze tekstu prowadzi się szybciej z kilkoma ustawieniami Obsidiana: skrótami do usuwania akapitu (Delete paragraph) oraz przesuwania linii w górę i w dół (Move line up / Move line down), numerami wierszy (Show line number) i wyłączoną czytelną długością wiersza (Readable line length), żeby plan zajmował całą szerokość okna. Ustaw je tak, jak Ci wygodnie.

## Współpraca

Zgłoszenia błędów, pomysły i pull requesty są mile widziane. Szczegóły w [CONTRIBUTING.md](CONTRIBUTING.md) (po angielsku). Problem z bezpieczeństwem zgłoś zgodnie z [SECURITY.md](SECURITY.md).

## Licencja

Copyright (C) 2026 HNT Apps

Plain Planner jest wolnym oprogramowaniem: możesz go rozpowszechniać i modyfikować na warunkach [GNU General Public License v3.0](LICENSE) opublikowanej przez Free Software Foundation. Każda rozpowszechniana zmodyfikowana wersja również musi być wydana na licencji GPL-3.0 wraz z kodem źródłowym. Wiążący jest angielski tekst licencji.

## Nazwa i forki

„Plain Planner” i „HNT Apps” to nazwy używane przez autora projektu. Forki są mile widziane na warunkach licencji, ale publikuj je pod własną nazwą i jasno zaznacz, że nie są oficjalną wtyczką.
