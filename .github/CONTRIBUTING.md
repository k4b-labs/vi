# Contributing to Vi

Thank you for helping. The Czech version is below.

- **Found a bug?** Open an issue with the bug form. One issue per bug is easiest to track; a longer list is fine too.
- **Have an idea?** Open an issue with the idea form and wait for an answer before you write code. Vi has its own direction, and some good ideas will not fit it.
- **Security problem?** Do not open a public issue. See the [security policy](SECURITY.md).

## Pull requests

- Small bug fixes can go straight to a pull request. For anything new or bigger, agree on it in an issue first; otherwise it may be declined.
- One pull request = one topic, with a test that fails without the fix.
- Run `npm ci` and `npm run check` in `frontend/`, and `python -m unittest discover -s tests` in the root.
- AI tools are welcome. Say that you used them, read the result yourself and write what you really tested.
- By contributing you agree to the MIT license of the project.

Vi is developed in a separate repository and published here with each release. An accepted change is therefore carried over by the maintainers, your pull request is closed with a note, and you are credited in the changelog. Fixes are collected and released together, so an issue labelled **fixed in next release** stays open until that release.

---

# Jak přispět do Vi

Děkujeme za pomoc.

- **Našli jste chybu?** Založte issue s formulářem pro chybu. Nejlépe se sleduje jedna chyba v jednom issue, delší seznam ale také nevadí.
- **Máte nápad?** Založte issue s formulářem pro nápad a před psaním kódu počkejte na odpověď. Vi má svůj směr a ne každý dobrý nápad do něj zapadne.
- **Bezpečnostní problém?** Nezakládejte veřejné issue. Postup je v [bezpečnostních pravidlech](SECURITY.md).

## Pull requesty

- Malou opravu můžete poslat rovnou. Cokoli nového nebo většího nejdřív domluvte v issue, jinak to může být odmítnuto.
- Jeden pull request = jedno téma, s testem, který bez opravy neprojde.
- Ve složce `frontend/` spusťte `npm ci` a `npm run check`, v kořeni `python -m unittest discover -s tests`.
- Nástroje AI nevadí. Napište, že jste je použili, výsledek si sami přečtěte a uveďte, co jste opravdu vyzkoušeli.
- Příspěvkem souhlasíte s licencí MIT, pod kterou projekt je.

Vi se vyvíjí v odděleném repozitáři a sem se zveřejňuje s každým vydáním. Přijatou změnu proto přeneseme my, pull request zavřeme s poznámkou a uvedeme vás v seznamu změn. Opravy se sbírají a vydávají společně: issue se štítkem **fixed in next release** zůstane otevřené do vydání.
