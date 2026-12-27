# Wichrowyspy

Gra strategiczna o latających wyspach dla 2-4 osób przy jednym ekranie. Wolne miejsca przy stole mogą zająć boty.

![Ekran tytułowy](docs/tytul.png)

Łączysz wyspy mostami linowymi, zbierasz to, co przyniesie wiatr, i rozbudowujesz przystanie. W każdej turze losujesz dwa kierunki wiatru i wybierasz, który z nich powieje. Zbierają wtedy wszyscy, którzy mają sieć na wyspach zgodnych z wiatrem, więc liczy się też to, komu pomagasz.

## Pobieranie

Pliki znajdziesz w zakładce [Releases](https://github.com/Walker7071/wichrowyspy/releases/latest):

| System | Plik |
| --- | --- |
| Windows 10 i 11 | `Wichrowyspy-…-instalator.exe` albo `Wichrowyspy-…-bez-instalacji.exe` |
| macOS | `Wichrowyspy-…-mac-arm64.dmg` (Apple Silicon) albo `…-mac-x64.dmg` (Intel) |
| Linux | `Wichrowyspy-…-linux-x86_64.AppImage` |

Aplikacja nie ma płatnego podpisu cyfrowego, dlatego system może ostrzec przy pierwszym uruchomieniu:

- **Windows:** wybierz „Więcej informacji”, a potem „Uruchom mimo to”.
- **macOS:** po pierwszej próbie otwarcia wejdź w Ustawienia systemowe, Prywatność i ochrona, i wybierz „Otwórz mimo to”.
- **Linux:** nadaj plikowi prawo do uruchamiania: `chmod +x Wichrowyspy-*.AppImage`.

Gra działa bez internetu i niczego nie wysyła.

## Jak grać

![Partia](docs/partia.png)

1. **Start.** Każdy stawia dwie przystanie, każdą z jednym mostem.
2. **Wiatr.** Losujesz dwa kierunki i wybierasz jeden. Czerwony płatek na tabliczce wyspy pokazuje jej wiatrowskaz. Wyspa zgodna z wiatrem daje 1 surowiec każdemu, kto ma na niej budynek lub most. Młyn podwaja zbiór.
3. **Wichura.** Dwa takie same kierunki porywają burzę. Nadmiar ponad 8 surowców przepada, a burza leci wzdłuż linii wiatru na wskazaną wyspę i ją blokuje.
4. **Budowa i handel.** Stawiasz mosty i przystanie, wymieniasz się z bankiem i z graczami, zagrywasz Odkrycia.
5. **Koniec.** Wygrywa, kto w swojej turze pierwszy zbierze 9, 12 albo 16 punktów, zależnie od wybranej długości partii.

| Budowla | Koszt | Co daje |
| --- | --- | --- |
| Most | pnącza, miedź | dostęp do sąsiedniej wyspy |
| Przystań | pnącza, len ×2, miód | 1 punkt |
| Młyn | len ×2, miedź ×2, kryształ | razem 2 punkty, podwójny zbiór |
| Targ | pnącza, miód ×2, kryształ | razem 2 punkty, bank 2:1 zamiast 3:1 |
| Latarnia | miód, miedź, kryształ ×2 | razem 2 punkty, ochrona przed burzą i 2 surowce przy każdej wichurze |
| Odkrycie | miód, miedź, kryształ | karta z talii |

Do tego dochodzą 3 losowe zaszczyty po 2 punkty i ruiny, które dają dodatkowy punkt oraz darmowe Odkrycie. Pełne zasady są w grze, pod przyciskiem „Jak grać”.

![Odkrycia](docs/odkrycia.png)

### Skróty

| Klawisz | Działanie |
| --- | --- |
| Spacja | losowanie wiatru, koniec tury |
| 1-6 | budowa |
| T | wymiana |
| C | Odkrycia |
| Esc | anulowanie, menu |
| F11 | pełny ekran |

Mapę przesuwasz myszą i przybliżasz kółkiem, a dwuklik przywraca widok. Partia zapisuje się sama po każdym ruchu.

## Dla programistów

Potrzebny jest Node.js 22 lub nowszy.

```bash
npm install
npm run dev        # wersja w przeglądarce, z podglądem zmian
npm start          # aplikacja na komputer
npm test           # testy zasad, map i botów
npm run simulate   # partie botów i statystyki balansu
npm run dist       # instalator dla bieżącego systemu, w katalogu release/
```

| Katalog | Zawartość |
| --- | --- |
| `src/engine` | zasady, generator map i boty, bez zależności od interfejsu |
| `src/render` | scena 3D w Three.js, modele tworzone w kodzie |
| `src/ui` | interfejs w Preact |
| `electron` | okno aplikacji |

Grafika, ikony, dźwięki i muzyka powstają w kodzie. Czcionki [Brygada 1918](https://fonts.google.com/specimen/Brygada+1918) i [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans) są na licencji SIL OFL.

Kod jest na [licencji MIT](LICENSE).
