import {
  dummyPaymentHandler,
  DefaultJobQueuePlugin,
  DefaultSchedulerPlugin,
  DefaultSearchPlugin,
  SearchStrategy,
  VendureConfig,
  LanguageCode,
} from "@vendure/core";
import {
  defaultEmailHandlers,
  EmailPlugin,
  EmailPluginDevModeOptions,
  EmailPluginOptions,
  emailVerificationHandler,
  FileBasedTemplateLoader,
  orderConfirmationHandler,
} from "@vendure/email-plugin";
import { AssetServerPlugin, configureS3AssetStorage } from "@vendure/asset-server-plugin";
import { DashboardPlugin } from "@vendure/dashboard/plugin";
import { GraphiqlPlugin } from "@vendure/graphiql-plugin";
import { GreekTranslationsPlugin } from "./plugins/greek-translations/greek-translations.plugin";
import { CustomerApprovalPlugin } from "./plugins/customer-approval/customer-approval.plugin";
import { customerApprovedHandler } from "./plugins/customer-approval/customer-approved.email-handler";
import { RootRedirectPlugin } from "./plugins/root-redirect/root-redirect.plugin";
import { TranslationSyncPlugin } from "./plugins/translation-sync/translation-sync.plugin";
import { CsvImportPlugin } from "./plugins/csv-import/csv-import.plugin";
import { localizeAccountEmails } from "./plugins/customer-approval/account-email-handlers";
import { B2BPostgresSearchStrategy } from "./plugins/search/b2b-search-strategy";
import { B2BSearchPlugin } from "./plugins/search/b2b-search.plugin";
import { CategoryFiltersPlugin } from "./plugins/category-filters/category-filters.plugin";
import { MembersOnlyPlugin } from "./plugins/members-only/members-only.plugin";
import { FacetCommentsPlugin } from "./plugins/facet-comments/facet-comments.plugin";
import { orderConfirmationEmailHandler } from "./plugins/checkout-options/config/order-confirmation-email-handler";
import { CheckoutOptionsPlugin } from "./plugins/checkout-options/checkout-options.plugin";
import { OrderNotificationsPlugin } from "./plugins/order-notifications/order-notifications.plugin";
import { createNewOrderEmailHandler } from "./plugins/order-notifications/new-order.email-handler";
import { ProductImageFilterPlugin } from "./plugins/product-image-filter/product-image-filter.plugin";
import "dotenv/config";
import path from "path";

const IS_DEV = process.env.APP_ENV === "dev";
const IS_WORKER = process.env.VENDURE_ROLE === "worker";
const serverPort = +process.env.PORT || 3000;
const useS3AssetStorage = !IS_DEV;
const withTrailingSlash = (url?: string) =>
  url?.trim() ? (url.trim().endsWith("/") ? url.trim() : `${url.trim()}/`) : undefined;
const assetUrlPrefix = withTrailingSlash(process.env.ASSET_URL_PREFIX);
// Local-only switches for running dev against a copy of production's schema
// (backend/scripts/prodlike-db.sh). Unset = normal dev behaviour; ignored outside dev.
const devSynchronize = process.env.DB_SYNCHRONIZE !== "false";
const devAssetUrlPrefix = withTrailingSlash(process.env.DEV_ASSET_URL_PREFIX);

if (
  useS3AssetStorage &&
  (!process.env.S3_BUCKET ||
    !process.env.S3_ACCESS_KEY_ID ||
    !process.env.S3_SECRET_ACCESS_KEY ||
    !process.env.S3_ENDPOINT)
) {
  throw new Error(
    "Cloudflare R2 asset storage is required. Set S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_ENDPOINT."
  );
}

// ---- Email -------------------------------------------------------------------------------
// Dev: emails are written to static/email/test-emails and viewable at /mailbox.
// Elsewhere: sent via SMTP when SMTP_HOST is set; otherwise not sent at all (never the dev
// mailbox, which would publicly expose password-reset links).
const STOREFRONT_URL = (process.env.STOREFRONT_URL?.trim() || "http://localhost:3001").replace(
  /\/$/,
  ""
);
const emailTemplateVars = {
  // Logo and links in the shared email header.
  storefrontUrl: STOREFRONT_URL,
  fromAddress: process.env.EMAIL_FROM?.trim() || '"ARIA Bags & Hats" <noreply@example.com>',
  verifyEmailAddressUrl: `${STOREFRONT_URL}/verify`,
  passwordResetUrl: `${STOREFRONT_URL}/reset-password`,
  changeEmailAddressUrl: `${STOREFRONT_URL}/account/verify-email`,
  // Used by the "your account is approved" email, which is always Greek.
  signInUrl: `${STOREFRONT_URL}/el/sign-in`,
};
// Customers are approved by an administrator (CustomerApprovalPlugin), not by clicking an
// email link, so the "verify your email" message is never sent. They get an email on approval.
// The order confirmation is replaced by one that is sent when the order is placed.
const emailHandlers = [
  orderConfirmationEmailHandler,
  ...defaultEmailHandlers.filter(
    (h) => h !== emailVerificationHandler && h !== orderConfirmationHandler
  ),
  customerApprovedHandler,
];
const emailTemplateLoader = new FileBasedTemplateLoader(
  path.join(__dirname, "../static/email/templates")
);
localizeAccountEmails();

if (!IS_DEV && !IS_WORKER && !process.env.SMTP_HOST) {
  console.warn(
    "[vendure-config] SMTP_HOST is not set: emails (password reset, order confirmation, account approval) will NOT be sent."
  );
}
if (!IS_DEV && !IS_WORKER && !process.env.STOREFRONT_URL?.trim()) {
  console.warn(
    "[vendure-config] STOREFRONT_URL is not set: links and the logo in emails will point to http://localhost:3001."
  );
}

// The "new order" email to the shop. In dev it always goes to the /mailbox.
const orderNotificationEmail =
  process.env.ORDER_NOTIFICATION_EMAIL?.trim() || (IS_DEV ? "shop@example.com" : "");
// Render sets RENDER_EXTERNAL_URL itself; PUBLIC_SERVER_URL is for any other host or a custom domain.
const publicServerUrl =
  withTrailingSlash(process.env.PUBLIC_SERVER_URL) ??
  withTrailingSlash(process.env.RENDER_EXTERNAL_URL) ??
  (IS_DEV ? `http://localhost:${serverPort}/` : undefined);
if (orderNotificationEmail) {
  emailHandlers.push(
    createNewOrderEmailHandler({
      recipient: orderNotificationEmail,
      dashboardUrl: publicServerUrl && `${publicServerUrl}dashboard`,
    })
  );
} else if (!IS_WORKER) {
  console.warn(
    "[vendure-config] ORDER_NOTIFICATION_EMAIL is not set: the shop gets no email when an order is placed."
  );
}

const emailPluginOptions: EmailPluginOptions | EmailPluginDevModeOptions = IS_DEV
  ? {
      devMode: true,
      outputPath: path.join(__dirname, "../static/email/test-emails"),
      route: "mailbox",
      handlers: emailHandlers,
      templateLoader: emailTemplateLoader,
      globalTemplateVars: emailTemplateVars,
    }
  : {
      transport: process.env.SMTP_HOST
        ? {
            type: "smtp",
            host: process.env.SMTP_HOST,
            port: +(process.env.SMTP_PORT || 587),
            secure: process.env.SMTP_SECURE === "true",
            auth: { user: process.env.SMTP_USER ?? "", pass: process.env.SMTP_PASSWORD ?? "" },
          }
        : { type: "none" },
      handlers: emailHandlers,
      templateLoader: emailTemplateLoader,
      globalTemplateVars: emailTemplateVars,
    };

const s3AssetStorage = useS3AssetStorage
  ? configureS3AssetStorage({
      bucket: process.env.S3_BUCKET!,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
      nativeS3Configuration: {
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION ?? "auto",
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE
          ? process.env.S3_FORCE_PATH_STYLE === "true"
          : true,
        signatureVersion: "v4",
      },
    })
  : undefined;

export const config: VendureConfig = {
  apiOptions: {
    port: serverPort,
    adminApiPath: "admin-api",
    shopApiPath: "shop-api",
    trustProxy: IS_DEV ? false : 1,
    // The following options are useful in development mode,
    // but are best turned off for production for security
    // reasons.
    ...(IS_DEV
      ? {
          adminApiDebug: true,
          shopApiDebug: true,
        }
      : {}),
  },
  authOptions: {
    tokenMethod: ["bearer", "cookie"],
    requireVerification: true,
    superadminCredentials: {
      identifier: process.env.SUPERADMIN_USERNAME,
      password: process.env.SUPERADMIN_PASSWORD,
    },
    cookieOptions: {
      secret: process.env.COOKIE_SECRET,
    },
  },
  dbConnectionOptions: {
    type: "postgres",
    // See the README.md "Migrations" section for an explanation of
    // the `synchronize` and `migrations` options.
    synchronize: IS_DEV && devSynchronize && !IS_WORKER,
    migrations: [path.join(__dirname, "./migrations/*.+(js|ts)")],
    logging: false,
    database: process.env.DB_NAME,
    schema: process.env.DB_SCHEMA,
    host: process.env.DB_HOST,
    port: +process.env.DB_PORT,
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
  },
  paymentOptions: {
    paymentMethodHandlers: [dummyPaymentHandler],
  },
  customFields: {
    Customer: [
      {
        name: "vatNumber",
        type: "string",
        label: [
          { languageCode: LanguageCode.en, value: "VAT Number" },
          { languageCode: LanguageCode.el, value: "Αριθμός ΦΠΑ" },
        ],
        public: true,
        nullable: false,
        defaultValue: "",
      },
      {
        name: "company",
        type: "string",
        label: [
          { languageCode: LanguageCode.en, value: "Company" },
          { languageCode: LanguageCode.el, value: "Εταιρεία" },
        ],
        public: true,
        nullable: false,
        defaultValue: "",
      },
      {
        // Business address given at registration (prefilled from VIES on the storefront).
        name: "address",
        type: "string",
        length: 512,
        label: [
          { languageCode: LanguageCode.en, value: "Business address" },
          { languageCode: LanguageCode.el, value: "Διεύθυνση επιχείρησης" },
        ],
        public: true,
        nullable: false,
        defaultValue: "",
      },
    ],
  },
  plugins: [
    GraphiqlPlugin.init(),
    AssetServerPlugin.init({
      route: "assets",
      assetUploadDir: path.join(__dirname, "../static/assets"),
      storageStrategyFactory: s3AssetStorage,
      // For local dev, the correct value for assetUrlPrefix should
      // be guessed correctly, but for production it will usually need
      // to be set manually to match your production url.
      // DEV_ASSET_URL_PREFIX (dev only) loads images from production while the DB is a prod copy.
      assetUrlPrefix: IS_DEV ? devAssetUrlPrefix : assetUrlPrefix,
    }),
    DefaultSchedulerPlugin.init(),
    DefaultJobQueuePlugin.init({ useDatabaseForBuffer: true }),
    DefaultSearchPlugin.init({
      bufferUpdates: false,
      indexStockStatus: true,
      searchStrategy: new B2BPostgresSearchStrategy() as unknown as SearchStrategy,
    }),
    B2BSearchPlugin,
    CategoryFiltersPlugin,
    EmailPlugin.init(emailPluginOptions),
    DashboardPlugin.init({
      route: "dashboard",
      appDir: IS_DEV
        ? path.join(__dirname, "../dist/dashboard")
        : path.join(__dirname, "dashboard"),
    }),
    // "/" → the Dashboard (the server has no page of its own at its root).
    RootRedirectPlugin.init({ to: "/dashboard/" }),
    GreekTranslationsPlugin,
    TranslationSyncPlugin,
    CsvImportPlugin,
    CustomerApprovalPlugin,
    MembersOnlyPlugin,
    FacetCommentsPlugin,
    CheckoutOptionsPlugin,
    OrderNotificationsPlugin,
    ProductImageFilterPlugin,
  ],
};
