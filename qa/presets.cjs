module.exports = async ({ p, run, state, snap, bench, sleep, log }) => {
  await p.keyboard.press('KeyG');
  await snap('panel');
  for (const name of ['Low', 'Medium', 'Ultra', 'Cinematic']) {
    await p.click('[data-preset="' + name + '"]');
    await sleep(1100);
    await bench(name);
  }
  await p.click('[data-preset="High"]');
  await p.click('#closeSettings');
  log.webgpu = await run(async () => {
    const gpu = await navigator.gpu?.requestAdapter();
    if (!gpu) return 'unavailable';
    const dev = await gpu.requestDevice(),
      tex = dev.createTexture({
        size: [4, 4],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      });
    const buffer = dev.createBuffer({ size: 1024, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = dev.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 1, 0, 1] },
      ],
    });
    pass.end();
    encoder.copyTextureToBuffer({ texture: tex }, { buffer, bytesPerRow: 256 }, [4, 4]);
    dev.queue.submit([encoder.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const pixel = [...new Uint8Array(buffer.getMappedRange()).slice(0, 4)];
    buffer.unmap();
    buffer.destroy();
    tex.destroy();
    dev.destroy();
    return { clearPixel: pixel };
  });
};
