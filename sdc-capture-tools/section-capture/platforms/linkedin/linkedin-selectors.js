// linkedin-selectors.js
// WHAT to find on LinkedIn pages (the "needed divs"). HOW it is captured is in
// linkedin-capture.js. Every field is explained in registry.js.

// The middle of this ID varies between renders.
const LINKEDIN_POST_DETAIL = "[id^='expanded'][id$='FeedType_FEED_DETAIL']";
const LINKEDIN_POST_CONTENT = LINKEDIN_POST_DETAIL + " > div > div:nth-of-type(1) > div";
const LINKEDIN_COMMENT_ID = "replaceableComment_urn:li:comment:(";
const LINKEDIN_POST_BUTTON =
  LINKEDIN_POST_DETAIL + " :is(button, [role='button']):not(:disabled):not([aria-disabled='true'])";

registerPlatform({
  id: "linkedin",
  label: "LinkedIn",
  match: (hostname) => /(^|\.)linkedin\.[a-z.]+$/.test(hostname),
  targets: [
    {
      id: "Profile_default",
      label: "Profile",
      startSelector: "[data-testid='lazy-column']",
      endSelector: "[data-testid='lazy-column']",
      clickBeforeCapture: [{ text: " more" }],
      skipButtonClick: ["[data-testid='carousel-children-container']"],
      removeBeforeCapture: [],
      removeAfterCapture: ["[role='toolbar']"],
      padding: { top: 10, bottom: 0, left: 10, right: 10 },
      itemsInclude: null,
      landingPageItems: null,
      photoSelect: null,
      panelSelector: null,
      unstickSelectors: null
    },
    {
      id: "section_tab_default",
      label: "Sections",
      startSelector: "[aria-label='Primary content']",
      endSelector: "[aria-label='Primary content']",
      clickBeforeCapture: [{ text: " more" }],
      skipButtonClick: null,
      removeBeforeCapture: [],
      removeAfterCapture: ["[role='toolbar']"],
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      itemsInclude: "[data-lazy-mount-id]",
      landingPageItems: null,
      photoSelect: null,
      panelSelector: null,
      unstickSelectors: null
    },
    {
      id: "related_highlights_rh",
      label: "Related Highlights",
      startSelector: LINKEDIN_POST_CONTENT + " > div:nth-of-type(1)",
      endSelector: LINKEDIN_POST_CONTENT + " > div:nth-of-type(3)",
      clickBeforeCapture: [
        {
          tag: `${LINKEDIN_POST_BUTTON}, ${LINKEDIN_POST_BUTTON} *`,
          text: "^(load|show|see) more comments$",
          match: "regex",
          visibleOnly: true
        }
      ],
      removeBeforeCapture: [],
      padding: { top: 0, bottom: 0, left: 0, right: 0 }
    }
  ],
  verified: true
});
