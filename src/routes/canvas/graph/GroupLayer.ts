import type { Box, Group } from './groupLayout';

/** Frames and titles of the groups. The titles keep a readable size at any zoom. */
export class GroupLayer {
    readonly element = document.createElement('div');
    private frames: { group: Group; frame: HTMLElement; title: HTMLElement }[] = [];

    constructor() {
        Object.assign(this.element.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' });
    }

    setGroups(groups: Group[], getName: (group: Group) => string) {
        this.element.replaceChildren();
        this.frames = groups.map((group) => {
            const frame = document.createElement('div'), title = document.createElement('div');
            Object.assign(frame.style, {
                position: 'absolute', left: '0', top: '0', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '8px',
                background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'center', overflow: 'hidden'
            });
            Object.assign(title.style, {
                color: 'white', fontWeight: '600', textAlign: 'center', textShadow: '0 0 4px black, 0 0 4px black',
                maxWidth: '100%', maxHeight: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 4px'
            });
            title.textContent = getName(group);
            frame.append(title);
            this.element.append(frame);
            return { group, frame, title };
        });
    }

    /** `toScreen` gives the pixels of a world box; null hides the groups. */
    update(toScreen: ((box: Box) => Box) | null, viewWidth: number, viewHeight: number, closed: boolean) {
        this.element.style.display = toScreen ? 'block' : 'none';
        if (!toScreen) return;
        for (const { group, frame, title } of this.frames) {
            const { x, y, width, height } = toScreen(group);
            const visible = Math.abs(x - viewWidth / 2) < (viewWidth + width) / 2 && Math.abs(y - viewHeight / 2) < (viewHeight + height) / 2;
            frame.style.display = visible ? 'flex' : 'none';
            if (!visible) continue;
            frame.style.transform = `translate(${x - width / 2}px, ${y - height / 2}px)`;
            frame.style.width = `${width}px`;
            frame.style.height = `${height}px`;
            // Closed, the title stands for the group; open, it leaves room for the cards.
            frame.style.alignItems = closed ? 'center' : 'flex-start';
            frame.style.background = closed ? '#2d3036' : 'rgba(255,255,255,0.03)';
            const fontSize = closed ? Math.min(22, Math.max(10, Math.min(height * 0.45, width / 9))) : 14;
            title.style.fontSize = `${fontSize}px`;
            title.style.lineHeight = '1.15';
            // Long titles use a second line when there is room for it.
            title.style.whiteSpace = closed && height > fontSize * 2.4 ? 'normal' : 'nowrap';
        }
    }
}
