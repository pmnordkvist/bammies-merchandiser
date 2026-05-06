const KLAVIYO_API_KEY = process.env.KLAVIYO_API_KEY;
const KLAVIYO_BASE_URL = "https://a.klaviyo.com/api";
const KLAVIYO_REVISION = "2024-10-15";

export interface KlaviyoTemplate {
  id: string;
  name: string;
  html: string;
  text: string;
  created: string;
  updated: string;
}

async function klaviyoFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${KLAVIYO_BASE_URL}/${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Klaviyo-API-Key ${KLAVIYO_API_KEY}`,
      revision: KLAVIYO_REVISION,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
      ...((options.headers as Record<string, string>) || {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Klaviyo API error ${response.status}: ${body}`);
  }

  // DELETE returns 204 with no body
  if (response.status === 204) return undefined as T;

  return response.json() as Promise<T>;
}

function parseTemplate(data: {
  id: string;
  attributes: {
    name: string;
    html: string;
    text: string;
    created: string;
    updated: string;
  };
}): KlaviyoTemplate {
  return {
    id: data.id,
    name: data.attributes.name,
    html: data.attributes.html,
    text: data.attributes.text,
    created: data.attributes.created,
    updated: data.attributes.updated,
  };
}

// Prefix used to identify templates created by this app
const APP_PREFIX = "[LPG] ";

export async function listKlaviyoTemplates(): Promise<KlaviyoTemplate[]> {
  const filter = encodeURIComponent('contains(name,"[LPG]")');
  const data = await klaviyoFetch<{
    data: {
      id: string;
      attributes: {
        name: string;
        html: string;
        text: string;
        created: string;
        updated: string;
      };
    }[];
  }>(`templates?filter=${filter}&sort=-updated`);

  return data.data.map(parseTemplate);
}

export async function getKlaviyoTemplate(id: string): Promise<KlaviyoTemplate> {
  const data = await klaviyoFetch<{
    data: {
      id: string;
      attributes: {
        name: string;
        html: string;
        text: string;
        created: string;
        updated: string;
      };
    };
  }>(`templates/${id}`);

  return parseTemplate(data.data);
}

export async function createKlaviyoTemplate(
  name: string,
  html: string
): Promise<KlaviyoTemplate> {
  const data = await klaviyoFetch<{
    data: {
      id: string;
      attributes: {
        name: string;
        html: string;
        text: string;
        created: string;
        updated: string;
      };
    };
  }>("templates", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "template",
        attributes: {
          name: `${APP_PREFIX}${name}`,
          editor_type: "CODE",
          html,
          text: "",
        },
      },
    }),
  });

  return parseTemplate(data.data);
}

export async function updateKlaviyoTemplate(
  id: string,
  html: string,
  name?: string
): Promise<KlaviyoTemplate> {
  const attributes: Record<string, string> = { html };
  if (name !== undefined) attributes.name = name;

  const data = await klaviyoFetch<{
    data: {
      id: string;
      attributes: {
        name: string;
        html: string;
        text: string;
        created: string;
        updated: string;
      };
    };
  }>(`templates/${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      data: {
        type: "template",
        id,
        attributes,
      },
    }),
  });

  return parseTemplate(data.data);
}

export async function deleteKlaviyoTemplate(id: string): Promise<void> {
  await klaviyoFetch<undefined>(`templates/${id}`, { method: "DELETE" });
}
