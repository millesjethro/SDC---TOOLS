registerCapture("onlyfans", {
  run: async (ctx) => {
    const { hasImage } = await Engine.sendMessageToTab(ctx.tab.id, {
      action: "hasVisibleImage",
      selector: ONLYFANS_COVER_START
    });
    if (!hasImage) {
      ctx.target = {
        ...ctx.target,
        startSelector: ONLYFANS_NO_COVER_START,
        padding: { ...ctx.target.padding, top: 10 }
      };
      ctx.captureTarget = ctx.target;
    }

    let region = await Engine.measure(ctx);
    region = await Engine.loadAll(ctx, region);
    const slice = await Engine.chooseSlice(ctx, region);
    if (slice.nothingLeft) return slice;
    const shot = await Engine.screenshot(ctx, slice);
    return Engine.finish(ctx, slice, shot);
  }
});
