type Marco = "apresentacao" | "passeio";

export function jaViu(marco: Marco): boolean {
  try {
    return localStorage.getItem(`lunar:visto:${marco}`) === "1";
  } catch {
    return true;
  }
}

export function marcarVisto(marco: Marco) {
  try {
    localStorage.setItem(`lunar:visto:${marco}`, "1");
  } catch {
    return;
  }
}
