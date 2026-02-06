import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { sumsubRequest } from "./sumsubClient";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

type AccessTokenResponse = { token: string; userId: string };

app.get("/health", (_req, res) => res.json({ ok: true }));

/**
 * Genera access token para WebSDK:
 * POST https://api.sumsub.com/resources/accessTokens/sdk
 * body: { userId, levelName, ttlInSecs, applicantIdentifiers? }
 */
app.post("/api/sumsub/access-token", async (req, res) => {
  try {
    const {
      userId,
      levelName,
      ttlInSecs = 600,
      email,
      phone,
    }: {
      userId: string;
      levelName: string;
      ttlInSecs?: number;
      email?: string;
      phone?: string;
    } = req.body;

    if (!userId || !levelName) {
      return res
        .status(400)
        .json({ error: "userId and levelName are required" });
    }

    // Request oficial (ejemplo Sumsub): /resources/accessTokens/sdk :contentReference[oaicite:5]{index=5}
    const payload: any = {
      userId,
      levelName,
      ttlInSecs,
    };

    // Opcional: identifiers (email/phone) según ejemplo de docs :contentReference[oaicite:6]{index=6}
    if (email || phone) {
      payload.applicantIdentifiers = {};
      if (email) payload.applicantIdentifiers.email = email;
      if (phone) payload.applicantIdentifiers.phone = phone;
    }

    const data = await sumsubRequest<AccessTokenResponse>({
      method: "POST",
      pathWithQuery: "/resources/accessTokens/sdk",
      body: payload,
    });

    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message ?? "Unknown error" });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Sumsub backend listening on http://localhost:${port}`);
});
