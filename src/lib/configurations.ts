/**
 * Every way to look at the graph. A configuration owns its positions and its settings, saved in
 * its own tables, and knows nothing of the others. The nodes, links and classes do not depend on it.
 *
 * To add one: describe it here, export its tables in `db/schema.ts`, and write its class in
 * `routes/canvas/graph/configurations`. The tables, the buttons and the sliders follow.
 */
export type SettingDefinition = {
    key: string;
    label: string;
    section: string;
    default: number;
    min: number;
    max: number;
    step?: number;
    logarithmic?: boolean;
    format?: 'multiplier' | 'thousands' | 'precise' | 'degrees' | 'pixels' | 'more';
    /** A color is a number too: 0xrrggbb. */
    isColor?: boolean;
    /** Its section is opened at first. */
    isMain?: boolean;
    /** Names of the values 0, 1, 2…, shown as buttons. They are saved as numbers: new ones go at the end. */
    choices?: readonly string[];
    /** Has the same value in every configuration, which all save it. */
    isShared?: boolean;
};

export type ConfigurationDefinition = {
    label: string;
    /** Prefix of the names of its tables. */
    table: string;
    /** Coordinates saved for each node. None when the layout is always computed. */
    axes: readonly ('x' | 'y' | 'z')[];
    settings: readonly SettingDefinition[];
};

/** Size in pixels below which a text cannot be read: a dot takes the place of its node. Without it, all the texts could be displayed at once, and each one slows the page down. The eye is the same in every configuration. */
export const MIN_TEXT_KEY = 'minText';
/** Width of a node from which its text goes to the next line, before scaling: the text is 100 high. Every configuration has it too. */
export const MAX_WIDTH_KEY = 'maxWidth';

/** Height of all the nodes, before scaling: a longer text is reduced to fit. Every configuration has it too. */
export const HEIGHT_KEY = 'cardHeight';

/** Color behind the graph. */
export const BACKGROUND_KEY = 'background';

export const toHexColor = (value: number) => '#' + value.toString(16).padStart(6, '0');
/** Whether a color is so light that what is drawn on it must be dark. */
export const isLight = (value: number) => 0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255) > 140;

const display = (nodeSize: number, levelMultiplier: number): SettingDefinition[] => [
    { key: 'nodeSize', label: 'Taille', section: 'Affichage', default: nodeSize, min: 4, max: 40 },
    { key: 'levelMultiplier', label: 'Par niveau', section: 'Affichage', default: levelMultiplier, min: 1, max: 2.5, step: 0.05, format: 'multiplier' },
    { key: MAX_WIDTH_KEY, label: 'Largeur max', section: 'Affichage', default: 1000, min: 300, max: 3000, step: 50 },
    { key: HEIGHT_KEY, label: 'Hauteur', section: 'Affichage', default: 600, min: 180, max: 1500, step: 20 },
    { key: MIN_TEXT_KEY, label: 'Lisible dès', section: 'Affichage', default: 8, min: 1, max: 30, format: 'pixels', isShared: true },
    { key: BACKGROUND_KEY, label: 'Fond', section: 'Affichage', default: 0x2b2622, min: 0, max: 0xffffff, isColor: true, isShared: true }
];

/** How the keyboard moves the camera, per second. Read by the camera at each frame. */
const flight: SettingDefinition[] = [
    { key: 'flySpeed', label: 'Vitesse', section: 'Navigation', default: 2000, min: 100, max: 100000, logarithmic: true },
    { key: 'flyBoost', label: 'Avec Maj', section: 'Navigation', default: 10, min: 1, max: 50, format: 'multiplier' },
    { key: 'turnSpeed', label: 'Rotation', section: 'Navigation', default: 45, min: 5, max: 180, step: 5, format: 'degrees' }
];
export const flightKeys = flight.map(({ key }) => key);

const forces: SettingDefinition[] = [
    { key: 'linkStrength', label: 'Liens', section: 'Forces', default: 1, min: 0.01, max: 100, logarithmic: true },
    { key: 'chargeStrength', label: 'Répulsion', section: 'Forces', default: 8, min: 0.01, max: 1000, logarithmic: true },
    { key: 'grouping', label: 'Regroupement', section: 'Forces', default: 0.35, min: 0, max: 1, step: 0.05 },
    { key: 'theta', label: 'Approximation', section: 'Forces', default: 0.9, min: 0.3, max: 5, step: 0.1 },
    { key: 'alphaDecay', label: 'Amortissement', section: 'Forces', default: 0, min: 0, max: 0.2, step: 0.0005, format: 'precise' },
    { key: 'chargeTicksSkipped', label: 'Pas sautés', section: 'Forces', default: 2, min: 0, max: 10 }
];

/** How the branches of the tree are placed. `TREE_SHAPES` has the same order. */
const treeShapes = ['Étoile', 'Horizontal', 'Vertical', '↓ Bas', '↑ Haut', '← Gauche', '→ Droite', 'Par niveau', 'Anneaux', 'Liste'] as const;
/** Where the paths go, from the sources to the targets. `layoutColumns` has the same order. */
const pathDirections = ['→ Droite', '← Gauche', '↓ Bas', '↑ Haut'] as const;

export const configurationDefinitions = {
    '2d': { label: '2D', table: 'View2D', axes: ['x', 'y'], settings: [...display(16, 1.6), ...forces] },
    '3d': {
        label: '3D', table: 'View3D', axes: ['x', 'y', 'z'],
        settings: [
            ...display(5, 1.6),
            { key: 'textDistance', label: "Texte jusqu'à", section: 'Affichage', default: 20000, min: 1000, max: 1000000, logarithmic: true, format: 'thousands' },
            { key: 'visibleDistance', label: "Visible jusqu'à", section: 'Affichage', default: 1000000, min: 0, max: 1000000, step: 1000, format: 'thousands' },
            ...flight,
            ...forces
        ]
    },
    levels: { label: 'Niveaux', table: 'Levels', axes: [], settings: display(16, 1.12) },
    groups: {
        label: 'Groupes', table: 'Groups', axes: [],
        settings: [
            { key: 'groupSize', label: 'Taille max', section: 'Groupes', default: 12, min: 4, max: 90 },
            { key: 'groupDepth', label: 'Étages max', section: 'Groupes', default: 6, min: 1, max: 12 },
            ...display(16, 1.12)
        ]
    },
    tree: {
        label: 'Arbre', table: 'Tree', axes: [],
        settings: [
            { key: 'shape', label: 'Disposition', section: 'Disposition', default: 0, min: 0, max: treeShapes.length - 1, choices: treeShapes, isMain: true },
            { key: 'depth', label: 'Niveaux', section: 'Affichage', default: 2, min: 1, max: 6 },
            ...display(16, 1.12)
        ]
    },
    paths: {
        label: 'Chemins', table: 'Paths', axes: [],
        settings: [
            { key: 'direction', label: 'Sens', section: 'Chemins', default: 0, min: 0, max: pathDirections.length - 1, choices: pathDirections, isMain: true },
            { key: 'detour', label: 'Détour', section: 'Chemins', default: 0, min: 0, max: 2, format: 'more', isMain: true },
            ...display(40, 1) // every step of a path must be read
        ]
    }
} as const satisfies Record<string, ConfigurationDefinition>;

export type ConfigurationId = keyof typeof configurationDefinitions;
export const configurationIds = Object.keys(configurationDefinitions) as ConfigurationId[];
export const isConfigurationId = (id: unknown): id is ConfigurationId => configurationIds.includes(id as ConfigurationId);
export const getDefinition = (id: ConfigurationId): ConfigurationDefinition => configurationDefinitions[id];

export type Settings = Record<string, number>;
/** Id of the node, then one number per axis. */
export type SavedPosition = number[];
export type SavedConfiguration = { positions: SavedPosition[]; settings: Settings };

export const isShared = (key: string) => configurationIds.some((id) => getDefinition(id).settings.some((setting) => setting.key === key && setting.isShared));

/** The known settings with a valid value. */
export function pickSettings(definition: ConfigurationDefinition, values: unknown): Settings {
    const source = (typeof values === 'object' && values !== null ? values : {}) as Record<string, unknown>;
    return Object.fromEntries(definition.settings
        .filter(({ key }) => Number.isFinite(source[key]))
        .map(({ key, min, max, isColor, choices }) => {
            const value = Math.min(max, Math.max(min, source[key] as number));
            return [key, isColor || choices ? Math.round(value) : value];
        }));
}
