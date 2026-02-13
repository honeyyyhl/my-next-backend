// import { verifyJWT } from "@/lib/auth";
// import corsHeaders from "@/lib/cors";
// import { getClientPromise } from "@/lib/mongodb";
// import { NextResponse } from "next/server";
// export async function OPTIONS(req) {
// return new Response(null, {
// status: 200,
// headers: corsHeaders,
// });
// }
// export async function GET (req) {
// const user = verifyJWT(req);
// if (!user) {
// return NextResponse.json(
// {
// message: "Unauthorized"
// },
// {
// status: 401,
// headers: corsHeaders
// }
// );
// }
// try {
// const client = await getClientPromise();
// const db = client.db("wad-01");
// const email = user.email;
// const profile = await db.collection("user").findOne({ email });
// console.log("profile: ", profile);
// return NextResponse.json(profile, {
// headers: corsHeaders
// })
// }
// catch(error) {
// console.log("Get Profile Exception: ", error.toString());
// return NextResponse.json(error.toString(), {
// headers: corsHeaders
// })
// }
// }

// /app/api/user/profile/route.js
import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { buildUserQueryFromPayload, verifyJWT } from "@/lib/auth";
import { toPublicImageUrl } from "@/lib/profileImageUrl";
import { NextResponse } from "next/server";

const DB_NAME = process.env.DB_NAME || "wad-01";

export async function OPTIONS(req) {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function GET(req) {
  try {
    const payload = verifyJWT(req);
    if (!payload) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db(DB_NAME);
    const query = buildUserQueryFromPayload(payload);
    if (!query) {
      return NextResponse.json(
        { message: "Unauthorized (invalid token payload)" },
        { status: 401, headers: corsHeaders }
      );
    }

    const user = await db.collection("user").findOne(
      query,
      { projection: { password: 0 } }
    );

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized (user not found)" },
        { status: 401, headers: corsHeaders }
      );
    }

    const responseUser = {
      ...user,
      id: user._id?.toString?.() || "",
      profileImage: toPublicImageUrl(req, user.profileImage),
    };

    return NextResponse.json(
      { success: true, user: responseUser },
      { status: 200, headers: corsHeaders }
    );
  } catch (e) {
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500, headers: corsHeaders }
    );
  }
}
