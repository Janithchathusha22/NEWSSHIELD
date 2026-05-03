import re
import string
import nltk
from nltk.corpus import stopwords

nltk.download('stopwords', quiet=True)

_base_stop_words = set(stopwords.words('english'))

# ⚠️ Scam indicator words stoplist එකෙන් ඉවත් කරනවා
# නැත්නම් clean_text() ඒව delete කරනවා — model දකින්නේ නෑ
PRESERVE_WORDS = {
    'urgent', 'click', 'free', 'secret', 'bonus', 'winner',
    'won', 'limited', 'exclusive', 'guarantee', 'cash', 'prize',
    'claim', 'verify', 'confirm', 'immediately', 'expires',
    'midnight', 'portal', 'signup', 'private', 'today'
}
stop_words = _base_stop_words - PRESERVE_WORDS


def clean_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = re.sub(f"[{re.escape(string.punctuation)}]", "", text)
    text = re.sub(r'\d+', '', text)
    text = " ".join([w for w in text.split() if w not in stop_words])
    return text.strip()


# ─────────────────────────────────────────────────────────────
# Rule-Based Scam / Clickbait Detector
# ─────────────────────────────────────────────────────────────
SCAM_PATTERNS = [
    # (regex pattern, weight, label)
    (r'\burgent[!.]*\b',                                        3, "urgency_word"),
    (r'\bclick\s+(here|now|the\s+link)\b',                      3, "click_cta"),
    (r'\bsecret\b.{0,30}\b(bonus|deal|program)\b',              3, "secret_offer"),
    (r'[\$£€]\s*[\d,]+\s*(bonus|grant|payment)',                3, "dollar_amount"),
    (r'\bsign[\s\-]?up\b',                                      1, "signup"),
    (r'\b(midnight|tonight|today only)\b',                      2, "deadline"),
    (r'\bbefore\s+(it\s+)?(closes|expires)\b',                  2, "closes_soon"),
    (r'\bprivate\s+portal\b',                                   2, "private_portal"),
    (r'\bgovernment\b.{0,40}\b(bonus|grant|payment|check)\b',   3, "govt_bonus"),
    (r'\bevery\s+citizen\b',                                    2, "every_citizen"),
    (r'\bact\s+now\b',                                          2, "act_now"),
    (r'\blimited\s+time\b',                                     2, "limited_time"),
    (r'\bwon\s+a\b|\byou\s+are\s+(a\s+)?winner\b',             3, "winner_claim"),
    (r'\bverify\s+your\b',                                      2, "verify_prompt"),

    # ── Health Misinformation ─────────────────────────────
    # "miracle cure / treatment" claims
    (r'\b(miracle|magical?|magic)\b.{0,30}\b(cure|remedy|treatment|juice|herb|pill|formula)\b',
                                                                3, "miracle_cure"),
    # "cure cancer / diabetes / AIDS in X days"
    (r'\bcure[sd]?\b.{0,50}\b(cancer|diabetes|hiv|aids|alzheimer|arthritis|obesity)\b',
                                                                3, "disease_cure_claim"),
    (r'\b(cancer|diabetes|hiv|aids)\b.{0,40}\b(cure[sd]?|eliminat|destroy|eradicat|reverse[sd]?)\b',
                                                                3, "disease_cure_alt"),
    # "in just X days / hours"
    (r'\bin\s+just\s+\d+\s+(days?|hours?|weeks?|minutes?)\b',  2, "quick_fix_claim"),
    # "doctors are furious / hate this / don't want you to know"
    (r'\bdoctors?\b.{0,30}\b(furiou|hate|angry|don\'?t want|hiding|suppress)\b',
                                                                3, "doctors_furious"),
    (r'\b(they|pharma|government|big\s+pharma)\b.{0,30}\b(don\'?t want|hiding|suppress|never tell)\b',
                                                                3, "suppressed_info"),
    # "ancient secret / remedy"
    (r'\bancient\b.{0,30}\b(secret|remedy|cure|formula|trick|method|recipe)\b',
                                                                3, "ancient_secret"),
    # "destroys / eliminates big pharma / pharmaceutical industry"
    (r'\b(destroy|eliminat|collaps).{0,40}\b(pharma|pharmaceutical|drug\s+industry|billion.dollar)\b',
                                                                2, "pharma_conspiracy"),
    # "drink this / eat this / do this every morning"
    (r'\b(drink|eat|take|use)\s+this\b.{0,40}\b(every\s+(morning|day|night)|daily)\b',
                                                                2, "daily_ritual_cta"),
    # "completely cure all types of"
    (r'\bcompletely\s+(cure|heal|eliminate|reverse|treat)\b',   2, "absolute_cure_claim"),
    (r'\bcure\s+all\s+(types?|kinds?|forms?)\b',                3, "cure_all_claim"),
    # "detox / cleanse your body"
    (r'\b(detox|cleanse)\b.{0,20}\b(your\s+)?(body|liver|kidney|blood|gut|colon)\b',
                                                                1, "detox_claim"),
    # "Big Pharma doesn't want you to know"
    (r'\bbig\s+pharma\b',                                       2, "big_pharma_mention"),
    # "lose X kg / lbs in X days guaranteed"
    (r'\blose\b.{0,20}\b\d+\s*(kg|lbs?|pounds?|kilos?)\b.{0,30}\b(days?|weeks?)\b',
                                                                3, "weight_loss_claim"),
    # "100% natural / no side effects"
    (r'\b(100\s*%|completely|totally)\s+(natural|safe|guaranteed|effective)\b',
                                                                2, "absolute_safety_claim"),
]

# Fixed cap: weight 9 = High, patterns කොච්චර add කළාත් score stable
# 1 strong rule (w=3) → 3/9 = 0.33 Medium
# 2 strong rules     → 6/9 = 0.67 High  ← Fake wins
# 3+ strong rules    → capped at 1.0
SCAM_NORMALIZE_CAP = 9


def detect_scam(text: str) -> dict:
    """
    Rule-based scam/clickbait score ගණනය කිරීම.
    Returns: { score: float (0-1), matched_rules: list, risk_level: str }
    """
    if not isinstance(text, str):
        return {"score": 0.0, "matched_rules": [], "risk_level": "Low"}

    text_lower = text.lower()
    raw_score = 0
    matched = []

    for pattern, weight, label in SCAM_PATTERNS:
        if re.search(pattern, text_lower):
            raw_score += weight
            matched.append(label)

    normalized = min(raw_score / SCAM_NORMALIZE_CAP, 1.0)

    if normalized >= 0.40:
        risk = "High"
    elif normalized >= 0.20:
        risk = "Medium"
    else:
        risk = "Low"

    return {
        "score": round(normalized, 4),
        "matched_rules": matched,
        "risk_level": risk
    }


# ─────────────────────────────────────────────────────────────
# Absurdity / Satire Detector
# WELFake model train කරලා නෑ satirical/absurd content detect
# කරන්න — ඒ නිසා neutrally-written nonsense "Real" වෙනවා.
# මේ detector එක ඒ blindspot cover කරනවා.
# ─────────────────────────────────────────────────────────────

# (regex pattern, weight, label)
# Weight: 1-3  →  3 = almost certainly fake/absurd
ABSURDITY_PATTERNS = [

    # ── Celestial body ownership / commerce ──────────────────
    (r'\b(buy|buying|bought|purchase|purchased|owns?|acquired?)\b.{0,40}\b(moon|sun|mars|planet|ocean|sky|clouds?|galaxy|universe|space)\b',
     3, "celestial_ownership"),

    (r'\b(moon|sun|mars|planet|stars?|sky)\b.{0,40}\b(real estate|property|land|territory|subscription)\b',
     3, "celestial_real_estate"),

    # ── Charging people for natural phenomena ────────────────
    (r'\bcharge\b.{0,50}\b(look|see|watch|view|observe)\b.{0,30}\b(moon|sun|stars?|sky|night|nature)\b',
     3, "charge_nature_viewing"),

    (r'\b(monthly|weekly|annual)\s+(subscription|fee|payment)\b.{0,40}\b(look|see|watch|view)\b',
     3, "subscription_viewing"),

    # ── Impossible announcements ─────────────────────────────
    (r'\b(announces?|confirms?|declares?|reveals?|says?)\b.{0,30}\b(he|she|they)\s+is\s+(buying|selling|owning)\b.{0,30}\b(moon|sun|mars|earth|ocean|sky)\b',
     3, "impossible_purchase_announcement"),

    (r'\b(elon musk|jeff bezos|bill gates|mark zuckerberg|donald trump|joe biden)\b.{0,60}\b(moon|mars|sun|planet|ocean|sky|weather|gravity|air)\b',
     2, "celeb_absurd_claim"),

    # ── Satirical pricing of basic rights/nature ─────────────
    (r'\bfee\b.{0,30}\b(breathe|breathing|sunlight|moonlight|rainfall|gravity)\b',
     3, "fee_basic_rights"),

    (r'\btax\b.{0,30}\b(sunlight|moonlight|rainfall|air|gravity|oxygen)\b',
     3, "tax_natural_phenomena"),

    # ── Prime real estate / space real estate ────────────────
    (r'\bprime\s+real\s+estate\b.{0,40}\b(moon|mars|space|sky|universe|galaxy)\b',
     3, "space_real_estate"),

    (r'\b(moon|mars|space|asteroid)\b.{0,40}\bprime\s+real\s+estate\b',
     3, "space_real_estate_alt"),

    # ── Animals / creatures in impossible roles ──────────────
    (r'\b(dog|cat|horse|fish|bird|cow|pig|chicken)\b.{0,40}\b(elected|appointed|hired|named|becomes?)\b.{0,40}\b(president|ceo|minister|judge|mayor|senator)\b',
     3, "animal_official_role"),

    # ── Physics-defying / pseudoscience headlines ────────────
    (r'\b(scientists?|researchers?|nasa|cern)\b.{0,40}\b(teleport|time[\s\-]?travel|reverse\s+gravity|anti[\s\-]?gravity|faster[\s\-]?than[\s\-]?light)\b.{0,20}\b(confirms?|proves?|achieves?|discovers?)\b',
     2, "physics_defying_claim"),

    # ── Reptilian / conspiracy absurdity ─────────────────────
    (r'\b(reptilian|lizard\s+people|flat\s+earth|chemtrails)\b.{0,40}\b(confirms?|proves?|reveals?|admits?)\b',
     3, "conspiracy_absurdity"),

    # ── Invisible / undetectable products ───────────────────
    (r'\b(invisible|undetectable|mind[\s\-]?control)\b.{0,40}\b(chip|device|signal|chemical|substance)\b.{0,30}\b(water|food|air|vaccine)\b',
     3, "mind_control_claim"),
]

MAX_ABSURDITY_SCORE = sum(w for _, w, _ in ABSURDITY_PATTERNS)


def detect_absurdity(text: str) -> dict:
    """
    Satire/absurd claim detector.
    WELFake ML model miss කරන neutrally-written fake content detect කරනවා.

    Returns: { score: float (0-1), matched_rules: list, risk_level: str }
    """
    if not isinstance(text, str):
        return {"score": 0.0, "matched_rules": [], "risk_level": "Low"}

    text_lower = text.lower()
    raw_score = 0
    matched = []

    for pattern, weight, label in ABSURDITY_PATTERNS:
        if re.search(pattern, text_lower, re.IGNORECASE):
            raw_score += weight
            matched.append(label)

    # Cap at 1.0 — single strong pattern match (weight=3) → score=0.60 → High
    normalized = min(raw_score / 5.0, 1.0)

    if normalized >= 0.40:
        risk = "High"
    elif normalized >= 0.20:
        risk = "Medium"
    else:
        risk = "Low"

    return {
        "score": round(normalized, 4),
        "matched_rules": matched,
        "risk_level": risk
    }