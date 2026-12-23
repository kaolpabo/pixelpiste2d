# pixelpiste2d

Ett litet pixelartspel: åk skidor nedför backen och hoppa över hindren. Tryck på skärmen (eller tryck mellanslag) för att hoppa. Ankarliften och drönaren måste man ducka för: svep nedåt (dator: pil ner), håll kvar för att ducka längre. På mobil åks banan med telefonen liggande.

Trick: tryck två gånger snabbt för ett 360. Volt: hoppa och svep sedan åt höger (framåt) eller vänster (bakåt). På datorn: pil upp och sedan höger eller vänster pil.

Musik: stäng av och sätt på med notknappen, som syns hela tiden utom under åket, eller med M på tangentbordet. Pilen bredvid (eller N) byter låt.

Adressparametrar:
- `?for=namn` ger en persons förval av figur och kläder (se `KARAKTARER` i `spel.js`). Man kan byta i menyn på startskärmen; valet sparas på telefonen.
- `?for=m`, `as`, `ph`, `pa`, `b`, `mm` eller `z` startar med den figuren (för att dela spelet, t.ex. som QR-kod). Figurer som måste låsas upp går inte att välja så.
- `?backe=plan|trappa|mjuk` väljer backens stil
- `?klocka=21:30` visar spelet som om klockan var 21:30, `?klocka=snabb` spelar upp ett helt dygn på 48 sekunder
- `?sno=ja` låter det snöa hela tiden, `?sno=nej` aldrig (annars snöar det ibland)
- `?flingor=manga` ger en snöflinga efter varje hinder (för att testa), annars en ungefär var 50:e poäng
- `?nollstall=rekord` sätter rekordet till 0, `?nollstall=allt` även flingorna och de upplåsta kläderna
- `?hemtips=ja` visar texten om hemskärmen på startskärmen (annars visas den en gång, bara i Safari på iPhone)
- `?glasogon=mag|bla|rod|gron` tvingar en glasögonfärg (för att testa)

Testa lokalt på Windows: dubbelklicka på `testa_lokalt.cmd`. Spelet öppnas i webbläsaren; stäng det svarta fönstret när du är klar.
Med Python: `python3 -m http.server 8000` och öppna http://localhost:8000

Innan spelet läggs ut, om någon bild har ändrats: kör `packa_bilder.ps1`. Den samlar bilderna i `bilder.json`, så att sidan laddar snabbt.
