import "@/App.css";
import { lazy, Suspense, useEffect } from "react";
import Loader from "@/components/common/Loader";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { StoreProvider } from "@/lib/store";
import Layout from "@/components/layout/Layout";
import Home from "@/pages/Home";
import ErrorBoundary from "@/components/common/ErrorBoundary";
import OfflineNotice from "@/components/common/OfflineNotice";

const Shop = lazy(() => import("@/pages/Shop"));
const Collections = lazy(() => import("@/pages/Collections"));
const Product = lazy(() => import("@/pages/Product"));
const Checkout = lazy(() => import("@/pages/Checkout"));
const OrderSuccess = lazy(() => import("@/pages/OrderSuccess"));
const Account = lazy(() => import("@/pages/Account"));
const Wishlist = lazy(() => import("@/pages/Wishlist"));
const Track = lazy(() => import("@/pages/Track"));
const Drop = lazy(() => import("@/pages/Drop"));
const Policy = lazy(() => import("@/pages/Policy"));
const Unsubscribe = lazy(() => import("@/pages/Unsubscribe"));
const FitBuilder = lazy(() => import("@/pages/FitBuilder"));
const Blog = lazy(() => import("@/pages/Blog"));
const BlogPost = lazy(() => import("@/pages/BlogPost"));
const Refer = lazy(() => import("@/pages/Refer"));
const Student = lazy(() => import("@/pages/Student"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const Support = lazy(() => import("@/pages/Support"));
const About = lazy(() => import("@/pages/About"));
const Admin = lazy(() => import("@/pages/admin/Admin"));
const SignInPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.SignUpPage })));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

const Fallback = () => <Loader full />;

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <ClerkAuthProvider>
          <StoreProvider>
            <ScrollTop />
            <Toaster position="bottom-center" mobileOffset={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }} toastOptions={{ style: { borderRadius: 2, border: "2px solid #18181b" } }} />
            <OfflineNotice />
            <ErrorBoundary standalone>
            <Suspense fallback={<Fallback />}>
              <Routes>
                <Route path="/sign-in/*" element={<SignInPage />} />
                <Route path="/sign-up/*" element={<SignUpPage />} />
                <Route path="/admin/*" element={<Admin />} />
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/collections" element={<Collections />} />
                  <Route path="/collections/:slug" element={<Shop />} />
                  <Route path="/product/:slug" element={<Product />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/order/:id" element={<OrderSuccess />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/refer" element={<Refer />} />
                  <Route path="/student" element={<Student />} />
                  <Route path="/wishlist" element={<Wishlist />} />
                  <Route path="/track" element={<Track />} />
                  <Route path="/drops/:slug" element={<Drop />} />
                  <Route path="/policies/:slug" element={<Policy />} />
                  <Route path="/unsubscribe" element={<Unsubscribe />} />
                  <Route path="/fit-builder" element={<FitBuilder />} />
                  <Route path="/blog" element={<Blog />} />
                  <Route path="/blog/:slug" element={<BlogPost />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/about" element={<About />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
            </ErrorBoundary>
          </StoreProvider>
        </ClerkAuthProvider>
      </BrowserRouter>
    </HelmetProvider>
  );
}
