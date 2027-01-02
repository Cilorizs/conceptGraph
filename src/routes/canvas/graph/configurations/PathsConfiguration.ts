import type { CardSize } from '../cardMetrics';
import { buildAdjacency } from '../communities';
import type { Box } from '../groupLayout';
import { layoutColumns } from '../pathLayout';
import { MAX_PAIRS, PathFinder } from '../paths';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

/** Only the paths between some sources and some targets, in the chosen direction. */
export class PathsConfiguration extends ArrangedConfiguration {
    private neighbors: number[][] = [];
    private paths?: PathFinder;
    private box: Box = { x: 0, y: 0, width: 1, height: 1 };
    /** The links of the paths under the pointer. */
    private pointed?: Set<number>;
    private message = document.createElement('div');

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        Object.assign(this.message.style, {
            position: 'absolute', maxWidth: 'calc(100% - 32px)', padding: '6px 14px', borderRadius: '8px',
            background: 'var(--ui-raised)', color: 'var(--ui-text)', textAlign: 'center', pointerEvents: 'none', zIndex: '2147483646'
        });
        this.message.setAttribute('role', 'status');
        overlay.append(this.message);
    }

    detach() {
        this.pointed = undefined;
        this.message.remove();
    }

    graphChanged() {
        const { nodes, ends } = this.graph;
        this.neighbors = buildAdjacency(nodes.length, ends);
        this.pathsChanged();
    }

    /** The sources, the targets or the avoided nodes are not the same. */
    pathsChanged() {
        this.arrange();
        this.graph.fitView();
    }

    settingChanged(key: string) {
        super.settingChanged(key);
        this.beforeFrame();
        this.graph.fitView();
    }

    cardMeasured(before: CardSize, after: CardSize) {
        if (this.isMisjudged(before, after)) this.layoutDirty = true;
    }

    isHidden(index: number) { return !this.paths?.nodes.has(index); }

    linkOpacity(source: number, target: number) {
        const key = this.paths?.linkKey(source, target);
        if (key === undefined || !this.paths!.links.has(key)) return 0;
        return !this.pointed ? 0.6 : this.pointed.has(key) ? 1 : 0.1;
    }

    /** Shows the paths that go through the node under the pointer. */
    hover(index: number) {
        this.pointed = index < 0 || !this.paths ? undefined : this.paths.linksThrough(index);
        this.graph.restyle();
    }

    fit() {
        if (!this.paths?.nodes.size) return;
        // When it is too large to be read, from the sources.
        const first = this.graph.pathEnds.sources.map((id) => this.graph.indexOf(id)).find((index) => index !== undefined && !this.isHidden(index));
        this.showAround(first!, this.box, true);
    }

    /** The other nodes are nowhere. */
    goTo(camera: Parameters<ArrangedConfiguration['goTo']>[0], index: number) { if (!this.isHidden(index)) super.goTo(camera, index); }

    protected arrange() {
        const { nodes, target, pathEnds } = this.graph;
        const indexesOf = (ids: readonly number[]) => ids.map((id) => this.graph.indexOf(id)).filter((index) => index !== undefined);
        const sources = indexesOf(pathEnds.sources), targets = indexesOf(pathEnds.targets);
        const pairs = sources.length * targets.length;
        this.pointed = undefined;
        this.paths = pairs && pairs <= MAX_PAIRS
            ? new PathFinder(this.neighbors, sources, targets, this.settings.detour, new Set(indexesOf(pathEnds.avoided))) : undefined;
        this.showMessage(pairs);

        const { paths } = this;
        if (paths?.nodes.size) {
            const { positions, box } = layoutColumns(paths.columns(), (a, b) => paths.links.has(paths.linkKey(a, b)), this.neighbors, this.worldSizes(), this.settings.direction);
            this.box = box;
            nodes.forEach((_, i) => {
                // The hidden nodes wait in the middle, and spread from there when they appear.
                const [x, y] = positions.get(i) ?? [box.x, box.y];
                target[3 * i] = x;
                target[3 * i + 1] = y;
            });
        }
        this.graph.move();
        this.graph.restyle();
    }

    private showMessage(pairs: number) {
        const { sources, targets } = this.graph.pathEnds, lengths = this.paths?.lengths ?? [];
        const steps = (count: number) => `${count} étape${count > 1 ? 's' : ''}`;
        const least = Math.min(...lengths), most = Math.max(...lengths), missing = pairs - lengths.length;
        this.message.textContent =
            !sources.length || !targets.length ? "Dans une autre vue, choisissez une source (clic) et une cible (Maj+clic), puis revenez ici."
            : !pairs ? 'Les sources ou les cibles sont masquées, ou supprimées.'
            : pairs > MAX_PAIRS ? `Trop de chemins à chercher : ${pairs} paires de source et cible, pour ${MAX_PAIRS} au plus.`
            : !lengths.length ? 'Aucun chemin entre les sources et les cibles' + (this.graph.pathEnds.avoided.length ? ' sans passer par les nœuds évités.' : '.')
            : (least === most ? `Au plus court : ${steps(least)}` : `Au plus court : de ${least} à ${steps(most)}`)
                + (missing ? ` · ${missing} paire${missing > 1 ? 's' : ''} sur ${pairs} sans chemin` : '');
        // In a corner, where there is rarely a node, or in the middle of the empty view.
        Object.assign(this.message.style, lengths.length ? { left: '12px', top: '8px', transform: '' } : { left: '50%', top: '45%', transform: 'translateX(-50%)' });
    }
}
