import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSocratesScene } from "@/lib/socrates/scene";

const harness = vi.hoisted(() => {
  const created: Array<{ disposed: boolean }> = [];
  const observers: Array<{ callback: () => void }> = [];
  const config = { failRenderer: false };
  class FakeRenderer {
    disposed = false;
    constructor() {
      if (config.failRenderer) throw new Error("webgl unavailable");
      created.push(this);
    }
    setPixelRatio() {}
    setSize() {}
    setClearColor() {}
    render() {}
    dispose() {
      this.disposed = true;
    }
    forceContextLoss() {}
  }
  class FakeObserver {
    callback: () => void;
    constructor(callback: () => void) {
      this.callback = callback;
      observers.push(this);
    }
    observe() {}
    disconnect() {}
    unobserve() {}
  }
  return { created, observers, config, FakeRenderer, FakeObserver };
});

vi.mock("three", () => ({
  WebGLRenderer: harness.FakeRenderer,
  Scene: class {
    add() {}
  },
  SRGBColorSpace: "srgb",
  ACESFilmicToneMapping: 4,
  PerspectiveCamera: class {
    aspect = 1;
    position = { distanceToSquared: () => 1 };
    updateProjectionMatrix() {}
  },
  DirectionalLight: class {
    position = { set() {} };
  },
  HemisphereLight: class {},
  Vector3: class {
    subVectors() {
      return this;
    }
    normalize() {
      return this;
    }
    copy() {
      return this;
    }
    addScaledVector() {
      return this;
    }
  },
  Box3: class {
    setFromObject() {
      return this;
    }
    getCenter() {
      return { x: 0, y: 0, z: 0 };
    }
    getSize() {
      return { y: 1 };
    }
  },
  Mesh: class {},
  Color: class {},
  ShaderMaterial: class {},
}));

vi.mock("three/addons/controls/OrbitControls.js", () => ({
  OrbitControls: class {
    target = { copy() {} };
    update() {}
    dispose() {}
  },
}));

vi.mock("three/addons/loaders/GLTFLoader.js", () => ({
  GLTFLoader: class {
    setMeshoptDecoder() {
      return this;
    }
    loadAsync() {
      return Promise.resolve({ scene: { traverse() {} }, animations: [] });
    }
  },
}));

vi.mock("three/addons/libs/meshopt_decoder.module.js", () => ({
  MeshoptDecoder: {},
}));

vi.mock("three/addons/utils/SkeletonUtils.js", () => ({
  clone: (source: unknown) => source,
}));

vi.mock("@/lib/socrates/avatar", () => ({
  Avatar: class {
    root = {};
    setSpeaking() {}
    setExpression() {}
    setViseme() {}
    update() {}
  },
  visemeSample: () => ({ viseme: null, weight: 0 }),
}));

describe("scene deferred WebGL boot", () => {
  beforeEach(() => {
    harness.created.length = 0;
    harness.observers.length = 0;
    harness.config.failRenderer = false;
    vi.useFakeTimers();
    vi.stubGlobal("IntersectionObserver", harness.FakeObserver);
    vi.stubGlobal("ResizeObserver", harness.FakeObserver);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function boot() {
    return createSocratesScene(document.createElement("canvas"), document.createElement("div"), {
      mini: true,
    });
  }

  it("constructs the renderer only when the boot task fires and settles ready exactly once", async () => {
    const onReady = vi.fn();
    const onError = vi.fn();
    const scene = createSocratesScene(document.createElement("canvas"), document.createElement("div"), {
      mini: true,
      onReady,
      onError,
    });
    expect(harness.created).toHaveLength(0);
    expect(onReady).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(50);
    expect(harness.created).toHaveLength(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
    scene.dispose();
    expect(harness.created[0]?.disposed).toBe(true);
  });

  it("cancels the boot task when disposed before init so the renderer is never constructed", async () => {
    const onReady = vi.fn();
    const onError = vi.fn();
    const scene = createSocratesScene(document.createElement("canvas"), document.createElement("div"), {
      mini: true,
      onReady,
      onError,
    });
    scene.dispose();
    await vi.advanceTimersByTimeAsync(50);
    expect(harness.created).toHaveLength(0);
    expect(onReady).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("routes a renderer boot failure to onError exactly once and never to onReady", async () => {
    harness.config.failRenderer = true;
    const onReady = vi.fn();
    const onError = vi.fn();
    const scene = createSocratesScene(document.createElement("canvas"), document.createElement("div"), {
      mini: true,
      onReady,
      onError,
    });
    await vi.advanceTimersByTimeAsync(50);
    expect(harness.created).toHaveLength(0);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    expect(() => scene.dispose()).not.toThrow();
  });

  it("treats resize callbacks before the renderer boots as safe no-ops", async () => {
    const scene = boot();
    expect(harness.observers.length).toBeGreaterThan(0);
    expect(() => harness.observers[0]?.callback()).not.toThrow();
    expect(harness.created).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(50);
    expect(harness.created).toHaveLength(1);
    scene.dispose();
  });
});
