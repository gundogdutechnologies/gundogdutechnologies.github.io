(() => {
  "use strict";

  // Experimental presentation path. Canvas 2D still renders the source pixels.
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
      uv = vec2(p.x, 1.0 - p.y);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D frameTexture;
    in vec2 uv;
    out vec4 pixel;
    void main() { pixel = texture(frameTexture, uv); }`;

  function attach(source) {
    const output = document.createElement("canvas");
    const gl = output.getContext("webgl2", {
      alpha: false, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: true
    });
    if (!gl) return null;

    const program = gl.createProgram();
    const texture = gl.createTexture();
    if (!program || !texture || gl.isContextLost()) {
      gl.deleteProgram(program);
      gl.deleteTexture(texture);
      return null;
    }
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteTexture(texture);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return null;
    }

    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    output.setAttribute("aria-hidden", "true");
    Object.assign(output.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });
    const originalOpacity = source.style.opacity;
    let width = 0;
    let height = 0;
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      output.removeEventListener("webglcontextlost", dispose);
      output.remove();
      source.style.opacity = originalOpacity;
      if (!gl.isContextLost()) {
        gl.deleteTexture(texture);
        gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    }
    output.addEventListener("webglcontextlost", dispose, {once: true});

    function present() {
      if (disposed) return false;
      const w = source.width, h = source.height;
      if (!w || !h || w > maxTexture || h > maxTexture || gl.isContextLost()) {
        dispose();
        return false;
      }
      try {
        if (width !== w || height !== h) {
          width = output.width = w;
          height = output.height = h;
          gl.viewport(0, 0, width, height);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!output.isConnected) {
          source.after(output);
          source.style.opacity = "0";
        }
        return true;
      } catch {
        dispose();
        return false;
      }
    }

    return {present, dispose, renderer};
  }

  window.GNDWebGLPreview = {attach};
})();
