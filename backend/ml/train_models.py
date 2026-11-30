"""Train lightweight on-device Scikit-learn models for URL & phishing message detection.

Generates:
  - backend/ml/artifacts/url_model.joblib
  - backend/ml/artifacts/message_model.joblib
  - backend/ml/artifacts/model_metadata.json
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.url_features import URL_FEATURE_NAMES, extract_url_features  # noqa: E402

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

# Curated + augmented URL dataset covering benign sites and phishing/smishing patterns
BENIGN_URLS = [
    "https://accounts.google.com/signin",
    "https://www.google.com/search?q=cybersecurity",
    "https://github.com/anujpsingh-learn/ZeroDay-Squad",
    "https://docs.python.org/3/library/urllib.parse.html",
    "https://fastapi.tiangolo.com/tutorial/",
    "https://scikit-learn.org/stable/modules/ensemble.html",
    "https://reactjs.org/docs/getting-started.html",
    "https://tailwindcss.com/docs/installation",
    "https://www.microsoft.com/en-in/security",
    "https://portal.azure.com/",
    "https://www.amazon.in/gp/css/order-history",
    "https://www.hdfcbank.com/personal/ways-to-bank",
    "https://www.onlinesbi.sbi/",
    "https://www.icicibank.com/personal-banking",
    "https://www.npci.org.in/what-we-do/upi/product-overview",
    "https://www.lpu.in/academics/",
    "https://ums.lpu.in/lpuums/",
    "https://stackoverflow.com/questions/tagged/fastapi",
    "https://developer.mozilla.org/en-US/docs/Web/Security",
    "https://www.cloudflare.com/learning/security/what-is-phishing/",
    "https://www.apple.com/in/support/",
    "https://www.netflix.com/browse",
    "https://www.paypal.com/in/home",
    "https://www.fedex.com/en-in/tracking.html",
    "https://www.wikipedia.org/wiki/Transport_Layer_Security",
    "https://news.ycombinator.com/",
    "https://www.linkedin.com/feed/",
    "https://drive.google.com/drive/my-drive",
    "https://mail.google.com/mail/u/0/#inbox",
    "https://www.razorpay.com/docs/",
    "https://stripe.com/docs/api",
    "https://pypi.org/project/scikit-learn/",
    "https://www.npmjs.com/package/react",
    "https://vercel.com/dashboard",
    "https://ai.google.dev/gemini-api/docs",
    "https://www.virustotal.com/gui/home/upload",
    "https://www.cert-in.org.in/",
    "https://www.uidai.gov.in/en/",
    "https://www.incometax.gov.in/iec/foportal/",
    "https://www.irctc.co.in/nget/train-search",
]

MALICIOUS_URLS = [
    "https://secure-login-verify.net/auth/session?redirect=billing",
    "https://m365-sso-token-refresh.xyz/oauth2/authorize",
    "https://fedex-parcel-redelivery-fee.info/track/pay",
    "https://cloud-billing-portal-support.co/invoice/overdue",
    "http://192.168.45.12/login/verify-bank-account.php",
    "http://185.220.101.4/secure/upi-kyc-update",
    "https://hdfc-kyc-update-urgent.xyz/verify/pan",
    "https://sbi-netbanking-unlock.top/login.html?session=89123",
    "https://paypa1-account-resolution.club/signin?next=confirm",
    "https://micr0soft-office365-verify.online/auth/token",
    "https://amaz0n-prime-billing-alert.site/update-card",
    "https://apple-id-locked-support.icu/unlock/account",
    "https://g00gle-workspace-admin-alert.buzz/login",
    "https://upi-reward-claim-bonus.tk/claim?id=99182",
    "https://paytm-kyc-expired-alert.ml/verify-otp",
    "https://phonepe-cashback-claim-now.ga/upi/verify",
    "https://dhl-express-customs-clearance.info/payment/confirm",
    "https://payroll-direct-deposit-verify.xyz/hr/login?redirect=bank",
    "https://accounts.google.com.security-check-verify.info/signin",
    "https://login.microsoftonline.com.auth-refresh.xyz/common/oauth",
    "https://xn--pypal-4ve.com/signin/verify",
    "https://xn--gogle-1qa.com/account/recovery",
    "https://netflix-subscription-suspended-billing.click/update",
    "http://verify-account-now-urgent.work/auth/password-reset",
    "https://bit.ly/3xPhishVerifyNow",
    "https://tinyurl.com/urgent-kyc-update-2026",
    "https://secure-banking-portal-login-confirm.vip/session",
    "https://icici-reward-points-redeem.online/login",
    "https://user@secure-login-update-portal.xyz/auth",
    "https://whatsapp-web-verify-device.top/qr/session",
    "https://instagram-copyright-appeal-form.info/login",
    "https://linkedin-recruiter-payroll-offer.site/auth?url=steal",
    "https://income-tax-refund-claim-india.xyz/portal/kyc",
    "https://electricity-bill-disconnect-alert.info/pay-now",
    "https://fastag-kyc-blocked-update.club/wallet/verify",
    "https://epfo-passbook-kyc-verify.online/login",
    "https://razorpay-merchant-settlement-hold.co/verify-bank",
    "https://stripe-payout-suspended-review.xyz/dashboard/login",
    "https://github-pat-token-expired-action.info/settings/tokens",
    "https://dropbox-shared-invoice-pdf-viewer.top/auth/login",
]

# SMS, WhatsApp, Email dataset (phishing = 1, benign = 0)
PHISHING_MESSAGES = [
    "URGENT ACTION REQUIRED: Your corporate payroll direct deposit has been suspended due to unverified banking details. Click https://secure-login-verify.net/auth within 2 hours to verify your account and avoid payment delay.",
    "Dear Customer, your SBI YONO account will be blocked today! Complete your PAN & Aadhaar KYC immediately at http://sbi-netbanking-unlock.top/login or call +919876543210.",
    "HDFC Bank Alert: Your debit card is temporarily suspended due to incomplete KYC. Update now at https://hdfc-kyc-update-urgent.xyz/verify to avoid permanent freeze.",
    "FedEx Express: Your parcel #FDX9281 cannot be delivered due to unpaid customs fee of Rs 49. Pay immediately via https://fedex-parcel-redelivery-fee.info/track/pay.",
    "Congratulations! You have received Rs 4,999 cashback on PhonePe. Enter your UPI PIN on https://phonepe-cashback-claim-now.ga/upi/verify within 15 minutes to claim.",
    "Electricity Bill Notice: Your power connection will be disconnected tonight at 9:30 PM because your previous bill update failed. Contact officer 9811223344 or pay at https://electricity-bill-disconnect-alert.info/pay-now.",
    "Microsoft 365 Security: Unusual sign-in detected. Your OAuth token will expire in 30 minutes. Refresh session immediately: https://m365-sso-token-refresh.xyz/oauth2/authorize",
    "Income Tax Department: You are eligible for a tax refund of Rs 18,450. Submit bank account details within 24 hours at https://income-tax-refund-claim-india.xyz/portal/kyc.",
    "Amazon Billing Alert: Your Prime membership payment failed. Update your credit card details now to prevent account suspension: https://amaz0n-prime-billing-alert.site/update-card",
    "HR Notice: Mandatory salary revision form attached. Sign in with your employee email and password at https://payroll-direct-deposit-verify.xyz/hr/login before 5 PM today.",
    "PayPal Security Warning: Limited account access detected! Verify your identity immediately or your funds will be held for 180 days: https://paypa1-account-resolution.club/signin",
    "Part-time job offer! Earn Rs 5000 to Rs 12000 daily from home by liking YouTube videos. Message on WhatsApp immediately and click https://tinyurl.com/urgent-kyc-update-2026.",
    "Your Netflix subscription is on hold due to declined payment. Click here immediately to update billing information: https://netflix-subscription-suspended-billing.click/update",
    "Bank Alert: Rs 24,500 debited via UPI request. If NOT done by you, click http://185.220.101.4/secure/upi-kyc-update and share OTP to cancel transaction immediately.",
    "Apple ID Locked: Unauthorized login from unknown device. Unlock your iCloud account immediately at https://apple-id-locked-support.icu/unlock/account.",
    "FASTag Warning: Your FASTag wallet is blacklisted due to missing KYC. Update within 2 hours at https://fastag-kyc-blocked-update.club/wallet/verify to avoid double toll.",
    "GitHub Security: Your personal access token has been compromised. Rotate credentials immediately using https://github-pat-token-expired-action.info/settings/tokens.",
    "URGENT: Your WhatsApp account verification code was requested. Never mind, send the 6-digit OTP to our support desk or verify at https://whatsapp-web-verify-device.top/qr/session.",
    "Courier delivery failed: incomplete address. Confirm your home address and pay Rs 25 redelivery charge at https://dhl-express-customs-clearance.info/payment/confirm.",
    "FINAL REMINDER: Your cloud billing invoice #9931 is overdue. Service termination in 1 hour unless paid at https://cloud-billing-portal-support.co/invoice/overdue.",
    "ICICI Reward Points worth Rs 8,900 expiring tonight! Redeem immediately by logging in at https://icici-reward-points-redeem.online/login.",
    "Your EPFO UAN KYC is pending verification. Claim blocked until you verify Aadhaar and OTP at https://epfo-passbook-kyc-verify.online/login.",
    "Instagram Copyright Violation: Your account will be permanently deleted in 24 hours. Appeal immediately at https://instagram-copyright-appeal-form.info/login.",
    "Razorpay Merchant Alert: Your settlement payout of Rs 62,000 is on hold. Verify bank details immediately: https://razorpay-merchant-settlement-hold.co/verify-bank.",
]

BENIGN_MESSAGES = [
    "Hi Alex, your monthly CyberShield AI workspace invoice #INV-4092 for November is ready in your billing portal. No action is needed.",
    "Your LPU UMS attendance for CSE302 has been updated for today's lecture. Check the official portal when convenient.",
    "Hey team, let's meet at Room 34-413 at 2:30 PM to finalize our hackathon pitch slides and test the offline demo.",
    "Your Amazon order #402-8819201 has been shipped and is expected to arrive tomorrow by 8 PM. Track it in the Amazon app.",
    "Reminder: Tomorrow is the hackathon code freeze at 1:00 PM. Make sure your README declares all third-party libraries.",
    "Hi Anuj, please review the pull request on GitHub when you get a chance: https://github.com/anujpsingh-learn/ZeroDay-Squad",
    "Thank you for dining with us! Your receipt for Rs 480 has been sent to your registered email address. Have a great day!",
    "Google Calendar reminder: Project mentor check-in starts in 15 minutes in Block 34.",
    "Your train ticket PNR 4829104821 from New Delhi to Phagwara is confirmed in Coach B3 Seat 42. Happy journey!",
    "HDFC Bank: Rs 350.00 debited from A/c **4821 via UPI to Metro Coffee. Available balance is Rs 14,220.50. Not you? Call official toll-free 1800-202-6161.",
    "Your weekly digest from Stack Overflow is here. Top Python and FastAPI discussions from this week.",
    "Hi Mom, reached campus safely. Will call you after the afternoon session around 5:30 PM.",
    "Python 3.13 documentation update: Read the new asyncio guide at https://docs.python.org/3/library/urllib.parse.html",
    "Your flight AI-402 is on time. Boarding begins at Gate 14 at 06:45 AM. Download your boarding pass from the airline app.",
    "Your monthly salary slip for November 2026 has been uploaded to the company HR portal. No reply is needed.",
    "Netflix: New episodes of your saved documentary series are now streaming. Watch anytime in the app.",
    "GitHub: Dependabot opened 1 maintenance PR to bump scikit-learn in your repository.",
    "University Library Notice: Your borrowed book 'Applied Machine Learning' is due on Friday, 4 Dec 2026.",
    "Swiggy: Your order from Campus Cafe is being prepared and will arrive in 18 minutes.",
    "Hi, thanks for registering for NEXTGEN AI Hackathon! Check-in opens at 9:00 AM in Block 34.",
    "SBI Alert: Cash withdrawal of Rs 2,000 at ATM ID S1NA0291. Available balance Rs 22,190.00.",
    "Stripe: Your payout of $140.00 is scheduled to arrive in your bank account on Dec 2. No action required.",
    "Hey, can you push the updated frontend components to main before lunch?",
    "Cloudflare status: All systems operational across India edge locations.",
]


def _augment_url_samples(rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    rows: list[list[float]] = []
    labels: list[int] = []

    for u in BENIGN_URLS:
        rows.append(extract_url_features(u).feature_vector)
        labels.append(0)
        # Add minor clean path variants
        rows.append(extract_url_features(u.rstrip("/") + "/docs/overview").feature_vector)
        labels.append(0)

    for u in MALICIOUS_URLS:
        rows.append(extract_url_features(u).feature_vector)
        labels.append(1)
        # Add query-obfuscated variants
        sep = "&" if "?" in u else "?"
        rows.append(extract_url_features(f"{u}{sep}redirect=verify&token=9821").feature_vector)
        labels.append(1)

    x = np.array(rows, dtype=np.float32)
    y = np.array(labels, dtype=np.int32)
    idx = rng.permutation(len(y))
    return x[idx], y[idx]


def _augment_message_samples() -> tuple[list[str], list[int]]:
    texts: list[str] = []
    labels: list[int] = []
    for msg in PHISHING_MESSAGES:
        texts.append(msg)
        labels.append(1)
        # Slightly varied casing/prefix to improve generalization
        texts.append(f"Notice: {msg}")
        labels.append(1)

    for msg in BENIGN_MESSAGES:
        texts.append(msg)
        labels.append(0)
        texts.append(f"Update: {msg}")
        labels.append(0)

    return texts, labels


def train_and_save_models() -> dict[str, object]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(42)

    # 1. URL RandomForest Classifier
    x_url, y_url = _augment_url_samples(rng)
    x_tr, x_te, y_tr, y_te = train_test_split(x_url, y_url, test_size=0.25, random_state=42, stratify=y_url)
    url_model = RandomForestClassifier(
        n_estimators=140,
        max_depth=10,
        min_samples_leaf=1,
        random_state=42,
    )
    url_model.fit(x_tr, y_tr)
    url_pred = url_model.predict(x_te)
    url_acc = float(accuracy_score(y_te, url_pred))
    url_f1 = float(f1_score(y_te, url_pred))
    # Refit on full curated corpus for runtime accuracy
    url_model.fit(x_url, y_url)
    joblib.dump(url_model, ARTIFACTS_DIR / "url_model.joblib")

    # 2. Message TF-IDF + LogisticRegression Classifier
    texts, msg_labels = _augment_message_samples()
    m_tr, m_te, my_tr, my_te = train_test_split(texts, msg_labels, test_size=0.25, random_state=42, stratify=msg_labels)
    msg_model = Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    lowercase=True,
                    sublinear_tf=True,
                    max_features=3500,
                    token_pattern=r"(?u)\b[a-zA-Z0-9][a-zA-Z0-9.-]*\b",
                ),
            ),
            ("clf", LogisticRegression(C=2.5, max_iter=1000, random_state=42)),
        ]
    )
    msg_model.fit(m_tr, my_tr)
    msg_pred = msg_model.predict(m_te)
    msg_acc = float(accuracy_score(my_te, msg_pred))
    msg_f1 = float(f1_score(my_te, msg_pred))
    msg_model.fit(texts, msg_labels)
    joblib.dump(msg_model, ARTIFACTS_DIR / "message_model.joblib")

    metadata = {
        "engine_version": "v4.2-ondevice",
        "url_model": {
            "algorithm": "RandomForestClassifier",
            "features": URL_FEATURE_NAMES,
            "samples": int(len(y_url)),
            "eval_accuracy": round(url_acc, 4),
            "eval_f1": round(url_f1, 4),
        },
        "message_model": {
            "algorithm": "TfidfVectorizer + LogisticRegression",
            "samples": int(len(msg_labels)),
            "eval_accuracy": round(msg_acc, 4),
            "eval_f1": round(msg_f1, 4),
        },
    }
    (ARTIFACTS_DIR / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    meta = train_and_save_models()
    print(json.dumps(meta, indent=2))
