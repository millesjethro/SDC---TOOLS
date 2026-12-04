// linkedin-capture.js
// HOW LinkedIn is captured. Which selectors are used is in linkedin-selectors.js.
//
// Steps:
//   Profile: click "...more" (skipping carousels) -> remove clutter ->
//   measure -> shoot.
//   Sections: remove clutter -> measure -> scroll to load everything
//   (clicking "...more" on the way) -> shoot.
//   Related Highlights: capture the post, optionally loading comments for a 15,000px slice.
// Which targets scroll the page first to load everything.
const LINKEDIN_LOADS_EVERYTHING = {
  Profile_default: false,
  section_tab_default: true
};

function linkedInPostId(url) {
  const pathname = new URL(url).pathname.replace(/%3a/gi, ":");
  const post = /^\/posts\/[^/]+-(?:ugcPost|activity|share)-(\d+)(?=-|\/?$)/i.exec(pathname);
  const update = /^\/feed\/update\/urn:li:(?:ugcPost|activity|share):(\d+)\/?$/i.exec(pathname);
  return post?.[1] || update?.[1];
}

function linkedInCommentRoots(id) {
  // The first number identifies the post. The second identifies each comment.
  return ["ugcPost", "activity", "share"]
    .map(type => `[id^='${LINKEDIN_COMMENT_ID}${type}:${id},'][id$=')']`).join(", ");
}

async function selectLinkedInDiscussion(ctx, target, postId, waitMs = 0) {
  const roots = postId ? `:is(${linkedInCommentRoots(postId)})` : null;
  const selectors = [
    ...(roots ? [`${roots} > div > div`, roots] : []),
    LINKEDIN_LOCAL_COMMENTS
  ];
  const { selector, error } = await Engine.sendMessageToTab(ctx.tab.id, {
    action: "findRenderedSelector",
    selectors,
    waitMs
  });
  if (error) throw new Error(error);
  ctx.itemsSelector = selector;
  ctx.endIncludesItems = true;
  ctx.target = selector ? { ...target, endSelector: [selector, target.endSelector] } : target;
  ctx.captureTarget = ctx.target;
  return selector;
}

registerCapture("linkedin", {
  // Which Section choices each target offers (see SECTIONS in engine.js).
  // None listed = every target gets Engine.SECTIONS.BASIC.
  sections: {
    related_highlights_rh: [
      { id: "no_comments", label: "Post" },
      { id: "with_comments_15k", label: "Post + Comments" }
    ]
  },

  run: async (ctx) => {
    const isPost = ctx.target.id === "related_highlights_rh";
    const withComments = isPost && ctx.section === "with_comments_15k";
    const postId = isPost ? linkedInPostId(ctx.tab.url) : null;
    const postTarget = ctx.target;
    let commentSelector;
    if (withComments) {
      ctx.includeStaticPrefixInLimit = true;
      commentSelector = await selectLinkedInDiscussion(ctx, postTarget, postId);
      if (!commentSelector) {
        await Engine.clickButtons({
          ...ctx,
          target: { ...postTarget, clickBeforeCapture: LINKEDIN_OPEN_COMMENTS }
        });
        commentSelector = await selectLinkedInDiscussion(ctx, postTarget, postId, 2000);
      }
    } else if (isPost) {
      ctx.target = {
        ...ctx.target,
        clickBeforeCapture: [],
        removeBeforeCapture: [
          ...postTarget.removeBeforeCapture,
          {
            selector: postId ? `${linkedInCommentRoots(postId)}, ${LINKEDIN_LOCAL_COMMENTS}` : LINKEDIN_LOCAL_COMMENTS,
            persistent: true
          }
        ]
      };
      ctx.captureTarget = ctx.target;
    }

    const loadsEverything = LINKEDIN_LOADS_EVERYTHING[ctx.target.id] || withComments;
    // (when loading everything, loadAll does the clicking instead)
    if (!loadsEverything) await Engine.clickButtons(ctx);
    await Engine.removeBefore(ctx);
    await Engine.hideStickyForContinue(ctx);
    let region;
    if (loadsEverything) region = await Engine.loadAll(ctx, await Engine.measure(ctx));
    if (withComments) {
      const loadedSelector = await selectLinkedInDiscussion(ctx, postTarget, postId);
      if (loadedSelector && loadedSelector !== commentSelector) {
        // A discussion opened while loading can introduce its own scroll container.
        region = await Engine.loadAll(ctx, await Engine.measure(ctx));
      }
      if (!loadedSelector) {
        throw new Error("No LinkedIn comments loaded. Open the post’s comments and try again.");
      }
    }
    if (isPost) {
      await Engine.clickButtons({
        ...ctx,
        target: {
          ...ctx.target,
          clickBeforeCapture: [LINKEDIN_EXPAND_POST_TEXT],
          skipButtonClick: [LINKEDIN_LOCAL_COMMENTS]
        }
      });
    }
    if (isPost || !region) region = await Engine.measure(ctx);
    const slice = await Engine.chooseSlice(ctx, region);
    if (slice.nothingLeft) return slice;
    const shot = await Engine.screenshot(ctx, slice);
    return Engine.finish(ctx, slice, shot);
  }
});
