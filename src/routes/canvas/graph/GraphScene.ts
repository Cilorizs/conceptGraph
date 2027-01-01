import type * as Three from 'three';
import { MAX_DOT, MIN_DOT } from './cardMetrics';

const TEXTURE_WIDTH = 256;
const QUAD = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];

/** Parts of a curved link. */
const LINK_SEGMENTS = 32;
/** From this many links, they are straight: each one is drawn several times less. */
const MAX_CURVED_LINKS = 10000;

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
/** Size of the shadow of a card, in its pixels before scaling. */
const SHADOW = 'const float SHADOW = 36.0;';

const CARD_VERTEX = /* glsl */ `${COMMON}
    ${HALO}
    ${SHADOW}
    uniform float uHiddenDistance;
    uniform float uTextDistance;
    uniform float uMinText;
    uniform vec3 uBackground;
    attribute float aIndex;
    attribute vec2 aSize;
    attribute vec4 aFill;
    attribute vec4 aBorder; // rgb + thickness relative to the height
    attribute vec3 aCorner; // radius, one pixel of the card before scaling, then its largest text, all relative to the height
    uniform bool uScreenDoor;
    attribute float aOpacity; // of the whole card, on top of the one of the fill
    attribute vec4 aHalo; // same, around the card. No halo when the thickness is 0
    varying vec4 vFill;
    varying vec4 vBorder;
    varying vec2 vPixel;
    varying vec2 vHalf;
    varying float vThickness;
    varying float vRadius;
    varying float vShadow;
    varying vec4 vHalo;
    void main() {
        vec4 center = projectionMatrix * viewMatrix * vec4(nodePosition(aIndex), 1.0);
        vec2 pixels = aSize * uPixelScale / center.w;
        // The size is fixed in the world. One pixel is only the least that can be drawn without flickering.
        float text = aCorner.z * pixels.y; // size of the largest one
        // As isReadable() decides it: a text that cannot be read only tires the eye, and a dot takes its place.
        bool isDot = uMinText > 0.0 && (text < uMinText || center.w > uTextDistance);
        pixels = isDot ? vec2(clamp(text / uMinText * ${MAX_DOT.toFixed(1)}, ${MIN_DOT.toFixed(1)}, ${MAX_DOT.toFixed(1)})) : max(pixels, vec2(1.0));
        vFill = vec4(aFill.rgb, aFill.a * aOpacity);
        vBorder = vec4(aBorder.rgb, aOpacity);
        vThickness = aBorder.a * pixels.y;
        // From afar the halo stays thick enough to find the node.
        vHalo = vec4(aHalo.rgb, aHalo.a > 0.0 ? max(aHalo.a * pixels.y, 4.0) : 0.0);
        vHalf = pixels * 0.5;
        vRadius = min(aCorner.x * pixels.y, min(vHalf.x, vHalf.y)); // as in CSS
        if (isDot) {
            vec3 seen = mix(uBackground, aFill.rgb, aFill.a);
            // A dot has no room for a border, which may be all that can be seen of the card.
            vFill = vec4(aBorder.a > 0.0 && distance(seen, uBackground) < 0.3 ? aBorder.rgb : seen, aOpacity);
            vThickness = 0.0;
            vRadius = vHalf.x;
        }
        // Blending would need sorting with a depth buffer: no shadow there.
        vShadow = uScreenDoor || isDot ? 0.0 : SHADOW * aCorner.y * pixels.y;
        pixels += 2.0 * max(vHalo.a * (1.0 + HALO_GLOW), vShadow * 1.5);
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
    varying float vShadow;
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
        if (edge > 0.0) {
            // Lower than the card, as if the light came from above.
            vec2 shifted = abs(vPixel + vec2(0.0, 0.4 * vShadow)) - vHalf + vRadius;
            float away = length(max(shifted, 0.0)) + min(max(shifted.x, shifted.y), 0.0) - vRadius;
            float shade = vShadow > 0.5 ? 0.4 * vBorder.a * pow(clamp(1.0 - away / vShadow, 0.0, 1.0), 2.0) : 0.0;
            if (shade < 0.004) discard;
            gl_FragColor = vec4(0.06, 0.04, 0.03, shade);
            return;
        }
        vec4 color = -edge < vThickness ? vBorder : vFill;
        // Only the corners need to be smoothed: a straight side ends with its row of pixels. A halo already surrounds a selected card.
        if (vHalo.a == 0.0 && min(corner.x, corner.y) > 0.0) color.a *= min(0.5 - edge, 1.0);
        // With a depth buffer, transparent cards are dithered: blending would need sorting.
        float threshold = (mod(floor(gl_FragCoord.x) + 3.0 * floor(gl_FragCoord.y), 8.0) + 0.5) / 8.0;
        if (uScreenDoor && color.a < threshold) discard;
        gl_FragColor = vec4(color.rgb, uScreenDoor ? 1.0 : color.a);
    }`;

const LINK_VERTEX = /* glsl */ `${COMMON}
    uniform bool uScreenDoor;
    uniform float uSegments;
    const float BEND = 0.06; // how far from the straight line, relative to the length
    attribute vec2 aEnds;
    attribute float aWidth;
    attribute vec4 aColor;
    varying vec4 vColor;
    varying float vOffset;
    varying float vHalfWidth;
    void main() {
        vec3 from = nodePosition(aEnds.x), to = nodePosition(aEnds.y), way = to - from;
        // Bent sideways, in the plane of the flat views, horizontally in space.
        vec3 bend = uScreenDoor ? cross(way, vec3(0.0, 1.0, 0.0)) : vec3(-way.y, way.x, 0.0);
        bend *= uSegments > 1.0 ? 4.0 * BEND : 0.0;
        // This quad is one part of the link.
        float start = position.z / uSegments, end = (position.z + 1.0) / uSegments;
        mat4 toClip = projectionMatrix * viewMatrix;
        vec4 a = toClip * vec4(from + way * start + bend * start * (1.0 - start), 1.0);
        vec4 b = toClip * vec4(from + way * end + bend * end * (1.0 - end), 1.0);
        const float NEAR = 0.5;
        if (a.w < NEAR && b.w < NEAR) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (a.w < NEAR) a = mix(a, b, (NEAR - a.w) / (b.w - a.w));
        if (b.w < NEAR) b = mix(b, a, (NEAR - b.w) / (a.w - b.w));
        vec4 p = mix(a, b, position.x + 0.5);
        // The direction of the curve at this point, the same for the next part: there is no gap between them.
        vec4 slope = toClip * vec4(way + bend * (1.0 - 2.0 * mix(start, end, position.x + 0.5)), 0.0);
        vec2 along = (slope.xy * p.w - p.xy * slope.w) * uViewport;
        float len = length(along);
        along = len > 1e-5 ? along / len : vec2(1.0, 0.0);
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
    /** Three numbers per card, see `aCorner`. */
    corners!: Float32Array;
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
            uTextDistance: { value: Infinity },
            uMinText: { value: 1 },
            uBackground: { value: new THREE.Vector3() },
            uScreenDoor: { value: depth },
            uSegments: { value: 1 }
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
        this.corners = new Float32Array(nodeCount * 3);
        this.halos = new Float32Array(nodeCount * 4);
        this.opacities = new Float32Array(nodeCount);
        this.linkWidths = new Float32Array(linkCount);
        this.linkColors = new Float32Array(linkCount * 4);

        const segments = linkCount > MAX_CURVED_LINKS ? 1 : LINK_SEGMENTS;
        this.uniforms.uSegments.value = segments;
        this.links = this.quads(linkCount, LINK_VERTEX, LINK_FRAGMENT, false,
            { aEnds: [Float32Array.from(links), 2], aWidth: [this.linkWidths, 1], aColor: [this.linkColors, 4] }, segments);
        this.cards = this.quads(nodeCount, CARD_VERTEX, CARD_FRAGMENT, this.depth, {
            aIndex: [Float32Array.from({ length: nodeCount }, (_, i) => i), 1],
            aSize: [this.sizes, 2], aFill: [this.fills, 4], aBorder: [this.borders, 4], aCorner: [this.corners, 3], aHalo: [this.halos, 4], aOpacity: [this.opacities, 1]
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

    cardsChanged() { this.touch(this.cards, ['aSize', 'aFill', 'aBorder', 'aCorner', 'aHalo', 'aOpacity']); }
    linksChanged() { this.touch(this.links, ['aWidth', 'aColor']); }

    setBackground(color: number) {
        // Written untouched, like the other colors.
        const [red, green, blue] = [color >> 16, (color >> 8) & 255, color & 255].map((channel) => channel / 255);
        this.renderer.setClearColor(new this.THREE.Color().setRGB(red, green, blue));
        this.uniforms.uBackground.value.set(red, green, blue);
    }

    resize(width: number, height: number) {
        this.renderer.setSize(width, height);
        this.uniforms.uViewport.value.set(width, height);
    }

    render(camera: Three.Camera, pixelScale: number, hiddenDistance: number, textDistance: number, minText: number) {
        this.uniforms.uPixelScale.value = pixelScale;
        this.uniforms.uHiddenDistance.value = hiddenDistance;
        this.uniforms.uTextDistance.value = textDistance;
        this.uniforms.uMinText.value = minText;
        this.renderer.render(this.scene, camera);
    }

    dispose() {
        this.clear();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.canvas.remove();
    }

    private quads(count: number, vertexShader: string, fragmentShader: string, depthWrite: boolean, attributes: Record<string, [Float32Array, number]>, segments = 1) {
        const THREE = this.THREE;
        const geometry = new THREE.InstancedBufferGeometry();
        // One quad per segment, whose number is the third coordinate.
        const numbers = Array.from({ length: segments }, (_, i) => i);
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(numbers.flatMap((n) => QUAD.map((value, i) => (i % 3 === 2 ? n : value))), 3));
        geometry.setIndex(numbers.flatMap((n) => [0, 1, 2, 0, 2, 3].map((corner) => 4 * n + corner)));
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
