// Spuštění záznamu na první ťuknutí (O398). Telefon a aplikace HA pustí video se zvukem jen hned po ťuknutí, adresa
// záznamu ale přijde až po odpovědi serveru. Proto se video odemkne už při ťuknutí (ještě bez adresy) a po načtení se
// pustí; když to prohlížeč i tak zakáže, hraje bez zvuku (zvuk se zapne v ovládání videa). Nikdy nevyhodí výjimku.

const silenced = new WeakSet<HTMLVideoElement>();

const play = async (v: HTMLVideoElement): Promise<string | undefined> => {
  try {
    await v.play();
    return undefined;
  } catch (e) {
    return (e as Error)?.name ?? "Error";
  }
};

/** Volat hned po ťuknutí, na stejném prvku videa, který pak dostane adresu. */
export function unlockVideo(v: HTMLVideoElement | null | undefined): void {
  if (!v) return;
  // Ztlumili jsme ho my, ne uživatel: s novým ťuknutím zkusit zase zvuk.
  if (silenced.delete(v)) v.muted = false;
  void play(v);
}

/** Volat při `loadeddata`: rozjede video, které prohlížeč nechal stát. */
export async function startVideo(v: HTMLVideoElement): Promise<void> {
  if (!v.paused || (await play(v)) !== "NotAllowedError") return;
  v.muted = true;
  silenced.add(v);
  await play(v);
}
