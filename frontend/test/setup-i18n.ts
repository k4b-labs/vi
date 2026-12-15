// Testy potřebují všechny jazyky hned (v balíčku se načítají až podle jazyka uživatele).
import { loadAllLanguages } from "../src/core/localize";

await loadAllLanguages();
