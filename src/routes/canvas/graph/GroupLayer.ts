import type { Box, Group } from './groupLayout';

const MIN_FONT_SIZE = 10;
/** For the groups without a style. The deeper the group, the lighter. */
const CLOSED_COLORS = ['#2d3036', '#3b4049', '#4a505b', '#59606d', '#68707f'];

/** How much of the background of its style an open group takes: what it contains must stand out. */
const OPEN_OPACITY = 0.14;

/** Frames and titles of the groups and of their subgroups, in the style of the node that names them. The titles keep a readable size at any zoom. */
export class GroupLayer {
    readonly element = document.createElement('div');
    private frames: { group: Group; frame: HTMLElement; fill: HTMLElement; title: HTMLElement }[] = [];
    private getClassName: (group: Group) => string = () => '';

    /** Names the open groups around the middle of the view whose title is out of it. */
    private path = document.createElement('div');

    constructor() {
        Object.assign(this.element.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' });
        Object.assign(this.path.style, {
            position: 'absolute', left: '8px', top: '8px', maxWidth: 'calc(100% - 16px)', padding: '3px 10px', borderRadius: '6px', background: '#1f2125',
            color: 'white', fontSize: '13px', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
        });
    }

    /** `getClassName` gives the CSS class of the style of a group, or nothing. It is read again at each update. */
    setGroups(groups: Group[], getName: (group: Group) => string, getClassName: (group: Group) => string) {
        this.getClassName = getClassName;
        this.element.replaceChildren();
        this.frames = groups.map((group) => {
            const frame = document.createElement('div'), title = document.createElement('div'), fill = document.createElement('div');
            Object.assign(frame.style, {
                position: 'absolute', left: '0', top: '0', borderWidth: '1px', borderStyle: 'solid', borderRadius: '8px',
                display: 'flex', justifyContent: 'center', overflow: 'hidden'
            });
            Object.assign(fill.style, { position: 'absolute', inset: '0', border: 'none', borderRadius: '0' });
            Object.assign(title.style, {
                position: 'relative', fontWeight: '600', textAlign: 'center',
                maxWidth: '100%', maxHeight: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 4px'
            });
            title.textContent = getName(group);
            frame.append(fill, title);
            this.element.append(frame);
            return { group, frame, fill, title };
        });
        this.element.append(this.path);
    }

    /** `toScreen` gives the pixels of a world box; null hides the groups. A closed group hides what it contains. */
    update(toScreen: ((box: Box) => Box) | null, viewWidth: number, viewHeight: number, isClosed: (group: Group) => boolean) {
        this.element.style.display = toScreen ? 'block' : 'none';
        if (!toScreen) return;
        const hidden = new Set<Group>();
        const path: string[] = [];
        for (const { group, frame, fill, title } of this.frames) {
            const { x, y, width, height } = toScreen(group);
            const isInside = group.parent !== null && hidden.has(group.parent);
            const visible = !isInside && Math.abs(x - viewWidth / 2) < (viewWidth + width) / 2 && Math.abs(y - viewHeight / 2) < (viewHeight + height) / 2;
            const closed = isClosed(group);
            if (closed || isInside) hidden.add(group);
            frame.style.display = visible ? 'flex' : 'none';
            if (!visible) continue;
            frame.style.transform = `translate(${x - width / 2}px, ${y - height / 2}px)`;
            frame.style.width = `${width}px`;
            frame.style.height = `${height}px`;
            // Closed, the title stands for the group; open, it leaves room for what the group contains.
            frame.style.alignItems = closed ? 'center' : 'flex-start';
            const className = this.getClassName(group);
            if (frame.className !== className) frame.className = fill.className = className;
            // Opaque even when the style is not: the nodes of a closed group are drawn behind it.
            frame.style.backgroundColor = closed ? 'var(--graph-background)' : 'transparent';
            frame.style.borderColor = className ? '' : 'color-mix(in srgb, var(--graph-ink) 25%, transparent)';
            fill.style.backgroundColor = className ? '' : closed ? CLOSED_COLORS[Math.min(group.depth, CLOSED_COLORS.length - 1)] : 'var(--graph-ink)';
            fill.style.opacity = String(closed ? 1 : className ? OPEN_OPACITY : 0.04);
            title.style.color = !closed ? 'var(--graph-ink)' : className ? '' : 'white';
            title.style.textShadow = closed ? 'none' : '0 0 4px var(--graph-halo), 0 0 4px var(--graph-halo)';
            const header = (group.header * height) / group.height;
            const fontSize = closed ? Math.min(22, Math.max(MIN_FONT_SIZE, Math.min(height * 0.45, width / 9)))
                : group.children.length ? Math.min(26, Math.max(MIN_FONT_SIZE, Math.min(header * 0.75, width / (0.6 * title.textContent!.length)))) : 14;
            title.style.fontSize = `${fontSize}px`;
            title.style.lineHeight = '1.15';
            // Long titles use a second line when there is room for it.
            title.style.whiteSpace = closed && height > fontSize * 2.4 ? 'normal' : 'nowrap';
            // The title follows the visible part of an open group.
            const offset = closed ? 0 : (Math.max(0, x - width / 2) + Math.min(viewWidth, x + width / 2)) / 2 - x;
            title.style.transform = `translateX(${offset}px)`;
            const isAround = Math.abs(x - viewWidth / 2) < width / 2 && Math.abs(y - viewHeight / 2) < height / 2;
            if (!closed && isAround && y - height / 2 < -fontSize / 2) path.push(title.textContent!);
        }
        this.path.style.display = path.length ? 'block' : 'none';
        this.path.textContent = path.join(' › ');
    }
}
