import type * as Three from 'three';

const TEXTURE_WIDTH = 256;
const QUAD = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];

const COMMON = /* glsl */ `
    uniform highp sampler2D uPositions;
    uniform vec2 uViewport;
    uniform float uPixelScale;
    vec3 nodePosition(float index) {
        int i = int(index + 0.5);
        return texelFetch(uPositions, ivec2(i % ${TEXTURE_WIDTH}, i / ${TEXTURE_WIDTH}), 0).xyz;
    }`;

/** Size of the glow around the ring of a halo, relative to it. */
const HALO = 'const float HALO_GLOW = 1.0;';

const CARD_VERTEX = /* glsl */ `${COMMON}
    ${HALO}
    uniform float uHiddenDistance;
    attribute float aIndex;
    attribute vec2 aSize;
    attribute vec4 aFill;
    attribute vec4 aBorder; // rgb + thickness relative to the height
    attribute float aRadius; // of the corners, relative to the height
    attribute float aOpacity; // of the whole card, on top of the one of the fill
    attribute vec4 aHalo; // same, around the card. No halo when the thickness is 0
    varying vec4 vFill;
    varying vec4 vBorder;
    varying vec2 vPixel;
    varying vec2 vHalf;
    varying float vThickness;
    varying float vRadius;
    varying vec4 vHalo;
    void main() {
        vec4 center = projectionMatrix * viewMatrix * vec4(nodePosition(aIndex), 1.0);
        vec2 pixels = aSize * uPixelScale / center.w;
        // The size is fixed in the world. One pixel is only the least that can be drawn without flickering.
        pixels = max(pixels, vec2(1.0));
        vFill = vec4(aFill.rgb, aFill.a * aOpacity);
        vBorder = vec4(aBorder.rgb, aOpacity);
        vThickness = aBorder.a * pixels.y;
        // From afar the halo stays thick enough to find the node.
        vHalo = vec4(aHalo.rgb, aHalo.a > 0.0 ? max(aHalo.a * pixels.y, 4.0) : 0.0);
        vHalf = pixels * 0.5;
        vRadius = min(aRadius * pixels.y, min(vHalf.x, vHalf.y)); // as in CSS
        pixels += 2.0 * vHalo.a * (1.0 + HALO_GLOW);
        vPixel = position.xy * pixels;
        gl_Position = center;
        gl_Position.xy += position.xy * pixels * 2.0 / uViewport * center.w;
        if (center.w > uHiddenDistance) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;

const CARD_FRAGMENT = /* glsl */ `
    ${HALO}
    uniform bool uScreenDoor;
    varying vec4 vFill;
    varying vec4 vBorder;
    varying vec2 vPixel;
    varying vec2 vHalf;
    varying float vThickness;
    varying float vRadius;
    varying vec4 vHalo;
    void main() {
        // Distance to the edge of the card, negative inside.
        vec2 corner = abs(vPixel) - vHalf + vRadius;
        float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - vRadius;
        float outside = edge / max(vHalo.a, 0.001);
        if (vHalo.a > 0.0 && outside > 0.0) {
            // A white line separates the ring from a border of the same color.
            float glow = 0.6 * pow(clamp(1.0 - (outside - 1.0) / HALO_GLOW, 0.0, 1.0), 2.0);
            float alpha = outside < 1.0 ? 1.0 : glow;
            // Written in the depth buffer, a glow would hide what is behind it.
            if (uScreenDoor && alpha < 1.0) discard;
            gl_FragColor = vec4(outside < 0.3 ? vec3(1.0) : vHalo.rgb, alpha);
            return;
        }
        if (edge > 0.0) discard;
        vec4 color = -edge < vThickness ? vBorder : vFill;
        // Only the corners need to be smoothed: a straight side ends with its row of pixels. A halo already surrounds a selected card.
        if (vHalo.a == 0.0 && min(corner.x, corner.y) > 0.0) color.a *= min(0.5 - edge, 1.0);
        // With a depth buffer, transparent cards are dithered: blending would need sorting.
        float threshold = (mod(floor(gl_FragCoord.x) + 3.0 * floor(gl_FragCoord.y), 8.0) + 0.5) / 8.0;
        if (uScreenDoor && color.a < threshold) discard;
        gl_FragColor = vec4(color.rgb, uScreenDoor ? 1.0 : color.a);
    }`;

const LINK_VERTEX = /* glsl */ `${COMMON}
    attribute vec2 aEnds;
    attribute float aWidth;
    attribute vec4 aColor;
    varying vec4 vColor;
    varying float vOffset;
    varying float vHalfWidth;
    void main() {
        vec4 a = projectionMatrix * viewMatrix * vec4(nodePosition(aEnds.x), 1.0);
        vec4 b = projectionMatrix * viewMatrix * vec4(nodePosition(aEnds.y), 1.0);
        const float NEAR = 0.5;
        if (a.w < NEAR && b.w < NEAR) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (a.w < NEAR) a = mix(a, b, (NEAR - a.w) / (b.w - a.w));
        if (b.w < NEAR) b = mix(b, a, (NEAR - b.w) / (a.w - b.w));
        vec2 along = (b.xy / b.w - a.xy / a.w) * uViewport;
        float len = length(along);
        along = len > 1e-5 ? along / len : vec2(1.0, 0.0);
        vec4 p = mix(a, b, position.x + 0.5);
        // The width is fixed in the world. Links thinner than a pixel fade instead, but stay perceptible.
        float trueWidth = aWidth * uPixelScale / p.w;
        float width = max(1.0, trueWidth);
        vHalfWidth = width * 0.5;
        vOffset = position.y * (width + 1.0);
        vColor = aColor;
        if (aColor.a < 0.99) vColor.a *= clamp(trueWidth, 0.25, 1.0);
        p.xy += vec2(-along.y, along.x) * vOffset * 2.0 / uViewport * p.w;
        gl_Position = p;
    }`;

const LINK_FRAGMENT = /* glsl */ `
    varying vec4 vColor;
    varying float vOffset;
    varying float vHalfWidth;
    void main() {
        gl_FragColor = vec4(vColor.rgb, vColor.a * clamp(vHalfWidth + 0.5 - abs(vOffset), 0.0, 1.0));
    }`;

/** Draws the whole graph in two draw calls: one for the links, one for the cards. */
export class GraphScene {
    readonly canvas: HTMLCanvasElement;
    sizes!: Float32Array;
    fills!: Float32Array;
    borders!: Float32Array;
    radii!: Float32Array;
    halos!: Float32Array;
    opacities!: Float32Array;
    linkWidths!: Float32Array;
    linkColors!: Float32Array;
    private renderer: Three.WebGLRenderer;
    private scene: Three.Scene;
    private positions!: Three.DataTexture;
    private cards?: Three.Mesh<Three.InstancedBufferGeometry, Three.ShaderMaterial>;
    private links?: Three.Mesh<Three.InstancedBufferGeometry, Three.ShaderMaterial>;
    private uniforms: Record<string, Three.IUniform>;

    constructor(private THREE: typeof Three, private depth: boolean) {
        this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
        // The colors come from CSS and are written untouched.
        this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
        this.canvas = this.renderer.domElement;
        this.scene = new THREE.Scene();
        this.scene.matrixWorldAutoUpdate = false;
        this.uniforms = {
            uPositions: { value: null },
            uViewport: { value: new THREE.Vector2(1, 1) },
            uPixelScale: { value: 1 },
            uHiddenDistance: { value: Infinity },
            uScreenDoor: { value: depth }
        };
    }

    setGraph(nodeCount: number, links: Uint32Array) {
        this.clear();
        const rows = Math.max(1, Math.ceil(nodeCount / TEXTURE_WIDTH));
        this.positions = new this.THREE.DataTexture(
            new Float32Array(TEXTURE_WIDTH * rows * 4), TEXTURE_WIDTH, rows, this.THREE.RGBAFormat, this.THREE.FloatType);
        this.uniforms.uPositions.value = this.positions;

        const linkCount = links.length / 2;
        this.sizes = new Float32Array(nodeCount * 2);
        this.fills = new Float32Array(nodeCount * 4);
        this.borders = new Float32Array(nodeCount * 4);
        this.radii = new Float32Array(nodeCount);
        this.halos = new Float32Array(nodeCount * 4);
        this.opacities = new Float32Array(nodeCount);
        this.linkWidths = new Float32Array(linkCount);
        this.linkColors = new Float32Array(linkCount * 4);

        this.links = this.quads(linkCount, LINK_VERTEX, LINK_FRAGMENT, false,
            { aEnds: [Float32Array.from(links), 2], aWidth: [this.linkWidths, 1], aColor: [this.linkColors, 4] });
        this.cards = this.quads(nodeCount, CARD_VERTEX, CARD_FRAGMENT, this.depth, {
            aIndex: [Float32Array.from({ length: nodeCount }, (_, i) => i), 1],
            aSize: [this.sizes, 2], aFill: [this.fills, 4], aBorder: [this.borders, 4], aRadius: [this.radii, 1], aHalo: [this.halos, 4], aOpacity: [this.opacities, 1]
        });
        // three draws opaque objects first, so that cards hide the links behind them in 3D.
        this.cards.renderOrder = 1;
        this.scene.add(this.links, this.cards);
    }

    setPositions(xyz: Float32Array) {
        const texels = this.positions.image.data as Float32Array;
        for (let i = 0, j = 0; i < xyz.length; i += 3, j += 4) {
            texels[j] = xyz[i];
            texels[j + 1] = xyz[i + 1];
            texels[j + 2] = this.depth ? xyz[i + 2] : 0;
        }
        this.positions.needsUpdate = true;
    }

    cardsChanged() { this.touch(this.cards, ['aSize', 'aFill', 'aBorder', 'aRadius', 'aHalo', 'aOpacity']); }
    linksChanged() { this.touch(this.links, ['aWidth', 'aColor']); }

    setBackground(color: number) {
        // Written untouched, like the other colors.
        this.renderer.setClearColor(new this.THREE.Color().setRGB((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255));
    }

    resize(width: number, height: number) {
        this.renderer.setSize(width, height);
        this.uniforms.uViewport.value.set(width, height);
    }

    render(camera: Three.Camera, pixelScale: number, hiddenDistance: number) {
        this.uniforms.uPixelScale.value = pixelScale;
        this.uniforms.uHiddenDistance.value = hiddenDistance;
        this.renderer.render(this.scene, camera);
    }

    dispose() {
        this.clear();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.canvas.remove();
    }

    private quads(count: number, vertexShader: string, fragmentShader: string, depthWrite: boolean, attributes: Record<string, [Float32Array, number]>) {
        const THREE = this.THREE;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(QUAD, 3));
        geometry.setIndex([0, 1, 2, 0, 2, 3]);
        geometry.instanceCount = count;
        for (const [name, [array, size]] of Object.entries(attributes))
            geometry.setAttribute(name, new THREE.InstancedBufferAttribute(array, size));
        const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader, fragmentShader, uniforms: this.uniforms, side: THREE.DoubleSide,
            transparent: !depthWrite, depthTest: this.depth, depthWrite
        }));
        mesh.frustumCulled = false;
        return mesh;
    }

    private touch(mesh: Three.Mesh<Three.InstancedBufferGeometry> | undefined, names: string[]) {
        if (mesh) for (const name of names) mesh.geometry.getAttribute(name).needsUpdate = true;
    }

    private clear() {
        for (const mesh of [this.cards, this.links]) {
            if (!mesh) continue;
            this.scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
        this.positions?.dispose();
    }
}
