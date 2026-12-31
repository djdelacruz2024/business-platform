/** The website draft, as the backend's /business/website returns it. */
export type SiteContent = {
  headline: string;
  tagline: string;
  about: string[];
  highlights: { title: string; text: string }[];
  call_to_action: string;
};

export type Website = {
  draft: SiteContent;
  draft_model: string;
  updated_at: string;
};
