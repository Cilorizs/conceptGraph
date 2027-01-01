export type Example = {
    /** Name of the file in `static`. */
    file: string,
    title: string,
    description: string,
};

/** The databases offered to the user. To add one: put its file in `static`, allow it in `.gitignore`, and describe it here. */
export const examples: Example[] = [
    { file: 'physique-lycee.db', title: 'La physique au lycée', description: 'Les notions de physique du lycée, de la seconde à la terminale : matière, mouvement, énergie, ondes.' },
    { file: 'integrale.db', title: "L'intégrale", description: "Plus de 1000 concepts avec leurs démonstrations, des bases jusqu'au théorème fondamental de l'analyse et ses applications." },
];
