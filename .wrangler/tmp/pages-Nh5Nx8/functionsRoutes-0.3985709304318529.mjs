import { onRequestOptions as __api_create_razorpay_subscription_ts_onRequestOptions } from "D:\\yodha mode\\functions\\api\\create-razorpay-subscription.ts"
import { onRequestPost as __api_create_razorpay_subscription_ts_onRequestPost } from "D:\\yodha mode\\functions\\api\\create-razorpay-subscription.ts"

export const routes = [
    {
      routePath: "/api/create-razorpay-subscription",
      mountPath: "/api",
      method: "OPTIONS",
      middlewares: [],
      modules: [__api_create_razorpay_subscription_ts_onRequestOptions],
    },
  {
      routePath: "/api/create-razorpay-subscription",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_create_razorpay_subscription_ts_onRequestPost],
    },
  ]