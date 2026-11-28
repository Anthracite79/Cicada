import type { Platform } from "@/lib/platforms";

export interface WalkthroughStep {
  title: string;
  body: string;
  action?: {
    label: string;
    url: string;
  };
}

export interface OAuthConfig {
  platform: Platform;
  authUrl: string;
  tokenUrl: string;
  scope: string;
  usePkce: boolean;
  tokenAuth?: "body" | "basic";
  extraAuthParams?: Record<string, string>;
  // Endpoint to call after connecting to verify the token and fetch profile
  verifyUrl: string;
  verifyTransform: (data: unknown) => {
    name: string;
    handle: string;
    avatar?: string;
    id: string;
  };
  walkthrough: WalkthroughStep[];
  requiresClientSecret: boolean;
}

const REDIRECT_NOTE = `Your redirect URI is shown below. Paste it exactly into the developer console. Cicada derives it from the website you saved in your brand profile (e.g. \`https://yourbrand.co.uk/cicada-auth.html\`). If no website is set, Cicada uses \`http://localhost:4873/callback\` as a fallback.`;

export const OAUTH_CONFIGS: Record<Platform, OAuthConfig> = {
  linkedin: {
    platform: "linkedin",
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    scope: "openid profile w_member_social email",
    usePkce: false,
    requiresClientSecret: true,
    verifyUrl: "https://api.linkedin.com/v2/userinfo",
    verifyTransform: (data) => {
      const d = data as {
        sub: string;
        name: string;
        email?: string;
        picture?: string;
      };
      return {
        id: d.sub,
        name: d.name,
        handle: d.email || d.name,
        avatar: d.picture,
      };
    },
    walkthrough: [
      {
        title: "Open the LinkedIn Developer Portal",
        body: "You'll create a free developer app to authorise Cicada. LinkedIn requires this for any tool that posts on your behalf.",
        action: {
          label: "Open developer.linkedin.com",
          url: "https://www.linkedin.com/developers/apps/new",
        },
      },
      {
        title: "Create a new app",
        body: "Fill in:\n- **App name:** Cicada (or anything you like)\n- **LinkedIn Page:** choose any page you admin (required by LinkedIn)\n- **Privacy policy URL:** any valid URL\n- Upload any image as the logo\n\nAccept the terms and click **Create app**.",
      },
      {
        title: "Request the right products",
        body: "In the **Products** tab, request:\n- **Sign In with LinkedIn using OpenID Connect** (instant approval)\n- **Share on LinkedIn** (instant approval)\n\nIf you manage a Company Page and want to post from it, also request *Community Management API* (manual review, optional).",
      },
      {
        title: "Upload the Cicada auth file to your site",
        body: "Download `cicada-auth.html` and upload it to the root of your website, so it's reachable at `https://yourbrand.com/cicada-auth.html`. If you haven't set a website in your brand profile, Cicada will use a localhost fallback instead.",
        action: { label: "Download cicada-auth.html", url: "CICADA_AUTH_FILE" },
      },
      {
        title: "Register the redirect URI",
        body: `In the **Auth** tab, under *OAuth 2.0 settings*, paste the URI shown below into **Authorized redirect URLs**. Click **Update**.`,
      },
      {
        title: "Copy your credentials",
        body: "At the top of the **Auth** tab you'll see your **Client ID** and **Client Secret**. Paste them in the next step and keep the secret safe.",
      },
    ],
  },

  facebook: {
    platform: "facebook",
    authUrl: "https://www.facebook.com/v19.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v19.0/oauth/access_token",
    scope: "public_profile,pages_show_list,pages_manage_posts,pages_read_engagement",
    usePkce: false,
    requiresClientSecret: true,
    verifyUrl: "https://graph.facebook.com/v19.0/me?fields=id,name,picture",
    verifyTransform: (data) => {
      const d = data as {
        id: string;
        name: string;
        picture?: { data?: { url?: string } };
      };
      return {
        id: d.id,
        name: d.name,
        handle: d.name,
        avatar: d.picture?.data?.url,
      };
    },
    walkthrough: [
      {
        title: "Open Meta for Developers",
        body: "You'll create a Meta app that covers both Facebook Pages and Instagram Business posting.",
        action: {
          label: "Open developers.facebook.com",
          url: "https://developers.facebook.com/apps/creation/",
        },
      },
      {
        title: "Create a new app",
        body: "Choose **Business** as the use case (not Consumer). Give it a name (e.g. Cicada) and your email, then click **Create app**.",
      },
      {
        title: "Add Facebook Login",
        body: "In your app dashboard, find **Add a product** → **Facebook Login for Business** → **Set up**. Pick *Authenticate and request data from users with JavaScript SDK* (or the regular web option).",
      },
      {
        title: "Upload the Cicada auth file to your site",
        body: "Click the button below to download `cicada-auth.html`. Upload it to the **root of your website** (the same folder as your homepage) so it's reachable at `https://yourbrand.com/cicada-auth.html`.\n\nThis tiny file is how your website hands the sign-in back to Cicada. It contains no secrets and is safe to leave there.\n\n**Need to test:** open `https://yourbrand.com/cicada-auth.html` in your browser — you should see a 'Handing off to Cicada...' card.",
        action: {
          label: "Download cicada-auth.html",
          url: "CICADA_AUTH_FILE",
        },
      },
      {
        title: "Add your website domain to App Domains",
        body: "Go to **App Settings → Basic**. In **App Domains**, add your website hostname (no `https://`, no path). For example: `yourbrand.com`. Click Save.",
      },
      {
        title: "Register the redirect URI",
        body: `Go to **Facebook Login for Business → Settings** (left sidebar). In **Valid OAuth Redirect URIs**, paste the URI shown below, press Enter so it appears as a pill, then click **Save Changes**.\n\nBecause this is your real HTTPS domain, Meta accepts it with default settings. No Enforce HTTPS toggle needed.`,
      },
      {
        title: "Grab your App ID and Secret",
        body: "Go to **App settings → Basic**. Copy your **App ID** and **App Secret** (click Show, confirm your password) and paste them in the next step.\n\n**Dev vs Live mode:** both work for you personally. You're automatically an Admin of the app you just created, so you can grant all the scopes Cicada needs in either mode. Live mode only matters if you want *other people* to authenticate through your app (which needs Meta App Review).\n\n**One more thing:** to post to a Facebook Page you must be an admin of that Page. Instagram Business accounts must be linked to a Facebook Page.",
      },
    ],
  },

  twitter: {
    platform: "twitter",
    authUrl: "https://twitter.com/i/oauth2/authorize",
    tokenUrl: "https://api.twitter.com/2/oauth2/token",
    scope: "tweet.read tweet.write users.read offline.access",
    usePkce: true,
    tokenAuth: "basic",
    requiresClientSecret: true,
    verifyUrl: "https://api.twitter.com/2/users/me",
    verifyTransform: (data) => {
      const d = data as { data: { id: string; name: string; username: string } };
      return {
        id: d.data.id,
        name: d.data.name,
        handle: `@${d.data.username}`,
      };
    },
    walkthrough: [
      {
        title: "Open the X Developer Portal",
        body: "You'll need a Basic or Free developer account. Free tier allows ~1,500 posts/month which is plenty for most businesses.",
        action: {
          label: "Open developer.x.com",
          url: "https://developer.x.com/en/portal/dashboard",
        },
      },
      {
        title: "Create a new project and app",
        body: "Inside your project, click **Add App**. Give it a name (e.g. Cicada). When it gives you API keys, you can skip those. We'll use OAuth 2.0 instead.",
      },
      {
        title: "Enable OAuth 2.0",
        body: `Open your app's **Settings → User authentication settings** → **Set up**.\n\n- **App permissions:** *Read and write*\n- **Type of App:** *Web App*\n- **Callback URI:** paste the URI shown below\n- **Website URL:** your own website\n\nSave. (If you haven't uploaded \`cicada-auth.html\` to your site yet, download it now and do that first.)`,
        action: { label: "Download cicada-auth.html", url: "CICADA_AUTH_FILE" },
      },
      {
        title: "Copy your OAuth 2.0 credentials",
        body: "After saving, X shows your **Client ID** and **Client Secret**. **Copy them NOW** as the secret won't be shown again. Paste them in the next step.",
      },
    ],
  },

  instagram: {
    platform: "instagram",
    authUrl: "https://www.facebook.com/v19.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v19.0/oauth/access_token",
    scope: "instagram_basic,instagram_content_publish,pages_show_list,business_management",
    usePkce: false,
    requiresClientSecret: true,
    verifyUrl: "https://graph.facebook.com/v19.0/me?fields=id,name",
    verifyTransform: (data) => {
      const d = data as { id: string; name: string };
      return { id: d.id, name: d.name, handle: d.name };
    },
    walkthrough: [
      {
        title: "Set up Instagram Business/Creator + Meta app",
        body: "Direct Instagram posting requires a **Business or Creator** Instagram account **linked to a Facebook Page**. Personal Instagram accounts cannot use the API.",
        action: {
          label: "Open developers.facebook.com",
          url: "https://developers.facebook.com/apps/creation/",
        },
      },
      {
        title: "Link your Instagram to a Facebook Page",
        body: "In the Facebook Business Suite, connect your Instagram Business account to a Facebook Page you admin. This is required for the API to work.",
        action: {
          label: "Open Meta Business Suite",
          url: "https://business.facebook.com/",
        },
      },
      {
        title: "Create a Meta app (if you haven't)",
        body: "Same as the Facebook flow. A single Meta app covers both. Choose **Business** as the use case.",
      },
      {
        title: "Add products",
        body: "Add both **Facebook Login for Business** and **Instagram Graph API** from the product list.",
      },
      {
        title: "Configure OAuth",
        body: "1. **App Settings → Basic** → add your website hostname (e.g. `yourbrand.co.uk`) to **App Domains**. Save.\n2. **Facebook Login for Business → Settings** → paste the redirect URI below into **Valid OAuth Redirect URIs**. Save.\n\nWith your real domain you don't need to toggle anything else. If you're using the localhost fallback, also turn **Enforce HTTPS** OFF.",
      },
      {
        title: "Copy your credentials",
        body: "Go to **App settings → Basic**. Copy your **App ID** and **App Secret** (click Show, confirm your password) and paste them in the next step.\n\nLeave the app in **Development** mode while testing.",
      },
    ],
  },

  tiktok: {
    platform: "tiktok",
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    scope: "user.info.basic,video.upload,video.publish",
    usePkce: true,
    requiresClientSecret: true,
    extraAuthParams: { client_key: "" }, // filled at runtime
    verifyUrl: "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url",
    verifyTransform: (data) => {
      const d = data as {
        data?: {
          user?: { open_id: string; display_name: string; avatar_url?: string };
        };
      };
      const u = d.data?.user;
      return {
        id: u?.open_id || "",
        name: u?.display_name || "",
        handle: u?.display_name || "",
        avatar: u?.avatar_url,
      };
    },
    walkthrough: [
      {
        title: "Open the TikTok Developer Portal",
        body: "You'll create a TikTok developer app. Posting via the Content Posting API requires app review by TikTok. Expect a few days of back-and-forth.",
        action: {
          label: "Open developers.tiktok.com",
          url: "https://developers.tiktok.com/apps",
        },
      },
      {
        title: "Create an app and add the Login Kit",
        body: "Add **Login Kit for Web** and **Content Posting API** products to your app. Request the `user.info.basic`, `video.upload`, and `video.publish` scopes.",
      },
      {
        title: "Configure redirect URL",
        body: `In the app's login kit configuration, paste the redirect URI shown below. (If you haven't uploaded \`cicada-auth.html\` to your website yet, download it first.)`,
        action: { label: "Download cicada-auth.html", url: "CICADA_AUTH_FILE" },
      },
      {
        title: "Submit for review (required)",
        body: "TikTok will not let you post until the app is approved. Submit for review with a clear description of what your app does. You can still authenticate and test `user.info` while waiting.",
      },
      {
        title: "Copy your Client Key and Secret",
        body: "Back on the app's *Manage app* page, copy your **Client Key** (used as client_id) and **Client Secret** and paste them in the next step.",
      },
    ],
  },
};
