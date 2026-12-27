const WEBSITE_ID = "381bf9ed-d5ba-4dd9-82f6-2aa9815e571c";

export function loadAnalytics(): void {
  // An overlay opened in OBS is not a visitor
  if (!import.meta.env.PROD || window.obsstudio !== undefined) return;

  const script = document.createElement("script");
  script.src = "/_i/c.js";
  script.dataset["websiteId"] = WEBSITE_ID;
  script.dataset["excludeSearch"] = "true";
  document.head.append(script);
}
