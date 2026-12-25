import { randomBytes } from "node:crypto";
import { hashSync } from "bcryptjs";
import { plus, local, stamp, checklist } from "../shared/domain.ts";
import type {
  Company,
  User,
  Job,
  Customer,
  Quote,
  Role,
} from "../shared/domain.ts";
export const id = () => randomBytes(12).toString("hex");
export const zone = "America/Chicago";
export function person(
  name: string,
  role: Role,
  email: string,
  hash: string,
  userId = id(),
): User {
  return {
    name,
    role,
    email,
    hash,
    id: userId,
    active: true,
    start: 480,
    end: 1080,
    breakAt: 720,
    leave: "",
    skills: [],
    epoch: 0,
  };
}
export function empty(scope: string, slug: string, name: string): Company {
  return {
    _id: scope + "/" + slug,
    scope,
    slug,
    name,
    zone,
    currency: "USD",
    zip: "787",
    buffer: 15,
    tax: 0,
    prefix: "INV",
    seq: 2000,
    rev: 0,
    clock: 0,
    users: [],
    customers: [],
    jobs: [],
    events: [],
    messages: [],
    tickets: [],
    services: [
      "AC repair",
      "HVAC maintenance",
      "Heating repair",
      "Duct inspection",
      "AC installation",
    ],
    prices: [
      { name: "Diagnostic visit", price: 8900, qty: "1" },
      { name: "Replacement capacitor", price: 6500, qty: "1" },
      { name: "Labor", price: 9600, qty: "1" },
    ],
    plan: "Team",
    subscription: "Trial",
    suspended: false,
    history: [],
    template: "",
    logo: "",
    keys: [],
    tokens: [],
  };
}
export function job(
  c: Company,
  k: Customer,
  service: string,
  issue: string,
  day: string,
): Job {
  return {
    id: id(),
    number: "FP-" + ++c.seq,
    customer: k.id,
    property: k.properties[0].id,
    service,
    issue,
    priority: "Normal",
    window: "Morning",
    requested: day,
    created: new Date(Date.now() + c.clock).toISOString(),
    status: "Unassigned",
    visits: [],
    notes: [],
    photos: [],
    quotes: [],
    checks: [],
    diagnosis: "",
    summary: "",
    parts: "",
    expense: 0,
    signature: "",
  };
}
const names = [
  "Maya Chen",
  "Ethan Brooks",
  "Olivia Torres",
  "Liam Foster",
  "Grace Lin",
  "Avery Walker",
  "Noah Bailey",
  "Aisha Shah",
  "Miles Perry",
  "Sofia Martinez",
  "Iris Wright",
  "Daniel Patel",
  "Lila King",
  "Finn Roberts",
  "Nora Scott",
  "Amelia James",
  "Ben Wright",
  "Theo Walsh",
  "Claire Hughes",
  "Aaron Wood",
  "Ari Long",
  "Julia Green",
  "Adam Diaz",
  "Vera Hayes",
  "Eli Ward",
  "Nina Russell",
  "Nat Wilson",
  "David Hill",
  "June Rose",
  "Sara Taylor",
  "Riley Reed",
  "Max Nguyen",
];
const areas = [
  "Mueller",
  "Hyde Park",
  "Zilker",
  "North Loop",
  "Tarrytown",
  "East Austin",
  "Brentwood",
  "South Congress",
];
const streets = [
  "Aldrich St",
  "Avenue G",
  "Barton Hills Dr",
  "North Loop Blvd",
  "Windsor Rd",
  "Garden St",
  "Woodrow Ave",
  "Congress Ave",
];
let fixtureHash = "";
export function seed(scope: string, river = false) {
  const c = empty(
      scope,
      river ? "riverbend" : "cedar",
      river ? "Riverbend Plumbing" : "Cedar Air & Heat",
    ),
    day = local(Date.now(), zone).day;
  c.clock = Date.parse(stamp(day, 615, zone)) - Date.now();
  c.expires = new Date(Date.now() + 86400000);
  if (river) {
    c.services = [
      "Leak repair",
      "Drain service",
      "Water heater",
      "Pipe inspection",
      "Fixture installation",
    ];
    c.prices[1].name = "Replacement valve";
  }
  const add = (name: string, role: Role, email: string, uid: string) => {
    const u = person(
      name,
      role,
      email + "@" + (role === "Platform" ? "fieldpro" : c.slug) + ".test",
      (fixtureHash ||= hashSync("FieldPro-Demo-2026!", 10)),
      uid,
    );
    c.users.push(u);
    return u;
  };
  add(river ? "Devon Ross" : "Casey Morgan", "Owner", "owner", "owner");
  if (!river) {
    add("Jordan Lee", "Dispatcher", "dispatch", "dispatch");
    add("Morgan Blake", "Billing", "billing", "billing");
    add("Sam Ellis", "Platform", "platform", "platform");
  }
  const technicians = (
    river
      ? ["Chris Bell", "Kai Wong"]
      : [
          "Alex Rivera",
          "Jamie Park",
          "Marcus Reed",
          "Sofia Garcia",
          "James Wilson",
          "Priya Shah",
          "Ben Carter",
          "Chloe Adams",
        ]
  ).map((n, i) => {
    let u = add(
      n,
      "Technician",
      river && !i ? "tech" : n.split(" ")[0].toLowerCase(),
      "tech" + i,
    );
    u.skills = c.services.filter((_, k) => i < 2 || k !== i % 5);
    if (i === 7) u.leave = day;
    return u;
  });
  for (let i = 0; i < (river ? 6 : 32); i++) {
    let name = river ? names[20 + i] : names[i],
      email =
        (river && !i ? "customer" : name.split(" ")[0].toLowerCase()) +
        "@" +
        c.slug +
        ".test";
    const k: Customer = {
      name,
      id: id(),
      email,
      phone: "(512) 555-01" + String(i).padStart(2, "0"),
      preference: i % 2 ? "SMS" : "Email",
      archived: false,
      notes: "",
      properties: Array.from({ length: i % 7 === 0 ? 2 : 1 }, (_, p) => ({
        id: id(),
        address: 2301 + i * 31 + p * 100 + " " + streets[(i + p) % 8],
        area: areas[(i + p) % 8],
        zip:
          "787" + ["23", "51", "04", "51", "03", "02", "56", "04"][(i + p) % 8],
        access: p ? "Side entrance" : "Ring bell on arrival",
        x: 12 + ((i * 37 + p * 13 + 47) % 75),
        y: 12 + ((i * 29 + p * 17 + 19) % 72),
        assets: [
          {
            name: river ? "Water heater" : "Outdoor condenser",
            model: river ? "WH-50" : "CA-36",
            serial: "TX-901" + i + p,
            warranty: plus(day, 310),
          },
          {
            name: river ? "Mixing valve" : "Air handler",
            model: "AH-22",
            serial: "AU-21" + i + p,
            warranty: plus(day, 200),
          },
        ],
      })),
    };
    c.customers.push(k);
    if (i < 2)
      add(name, "Customer", email.split("@")[0], "client" + i).customer = k.id;
  }
  const work = (
    i: number,
    t: number,
    d: string,
    m: number,
    s: string,
    duration = 75,
  ) => {
    const tech = technicians[t % technicians.length],
      k = c.customers[i % c.customers.length],
      service = tech.skills[i % tech.skills.length],
      j = job(
        c,
        k,
        service,
        [
          "Intermittent operation",
          "Annual service visit",
          "Inspect equipment noise",
          "Check system performance",
          "Replace aging unit",
        ][i % 5],
        d,
      );
    j.created = stamp(plus(d, -1), 630, zone);
    j.status = s;
    j.window = m < 720 ? "Morning" : "Afternoon";
    const at = stamp(d, m, zone),
      v = {
        id: id(),
        tech: tech.id,
        day: d,
        start: m,
        duration,
        at,
        status: s,
        share: s === "En route",
        depart: s === "En route" ? stamp(d, 612, zone) : undefined,
        started: ["Completed", "In progress", "Waiting for parts"].includes(s)
          ? at
          : undefined,
        ended: ["Completed", "Waiting for parts"].includes(s)
          ? stamp(d, m + duration, zone)
          : undefined,
      };
    j.visits.push(v);
    if (s === "Completed") {
      j.checks = checklist(service);
      j.summary =
        "Inspected system, replaced worn components and verified operation.";
      j.diagnosis = "Worn components";
    }
    c.jobs.push(j);
    return j;
  };
  for (let i = 0; i < (river ? 9 : 56); i++) {
    const d = plus(day, -i - 1),
      j = work(
        i,
        i % technicians.length,
        d,
        540,
        i === 2 ? "Waiting for parts" : "Completed",
      );
    if (i === 2) {
      j.visits[0].part = "Control board";
      j.diagnosis = "Control board fault";
      continue;
    }
    const amount = 8900 + ((i * 1937) % 41000),
      q: Quote = {
        number: "EST-" + ++c.seq,
        id: id(),
        date: d,
        due: plus(d, 7),
        items: [{ name: j.service, price: amount, qty: "1" }],
        total: amount,
        tax: 0,
        discount: 0,
        terms: "Service completed",
        version: 1,
        status: "Approved",
      };
    j.quotes.push(q);
    j.invoice = {
      ...q,
      id: id(),
      source: q.id,
      number: "INV-" + ++c.seq,
      status: "Issued",
      adjustments: [],
      payments:
        i % 8 === 3
          ? []
          : [
              {
                id: id(),
                date: d,
                amount: i % 8 === 4 ? 5000 : amount,
                method: "Demo card",
                actor: "Customer",
              },
              ...(i === 6
                ? [
                    {
                      id: id(),
                      date: d,
                      amount: -amount,
                      method: "Refund",
                      actor: "Billing",
                    },
                  ]
                : []),
            ],
    };
  }
  if (!river) {
    [
      [0, 795, 105],
      [1, 480, 75],
      [1, 630, 75],
      [1, 840, 90],
      [2, 540, 105],
      [2, 780, 75],
      [2, 945, 90],
      [3, 480, 90],
      [3, 660, 60],
      [3, 900, 90],
      [4, 615, 90],
      [4, 810, 135],
      [5, 495, 75],
      [5, 795, 90],
      [6, 555, 120],
      [6, 870, 135],
    ].forEach(([t, m, len], i) =>
      work(
        i + 4,
        t,
        day,
        m,
        m + len < 615
          ? "Completed"
          : m < 615
            ? "In progress"
            : m === 630 || m === 615
              ? "En route"
              : "Scheduled",
        len,
      ),
    );
  } else work(2, 0, day, 825, "Scheduled");
  for (let i = 1; i <= 5; i++) {
    const j = work(i, i % technicians.length, plus(day, i), 540, "Scheduled");
    if (i === 3) j.recurrence = "Monthly · " + zone;
    if (i < 3)
      j.quotes.push({
        id: id(),
        number: "EST-" + ++c.seq,
        version: 1,
        status: i === 1 ? "Declined" : "Draft",
        items: c.prices,
        total: 25000,
        terms: "Parts and labor",
        discount: 0,
        tax: 0,
        date: day,
        due: plus(day, 7),
      });
  }
  c.tickets.push({
    id: id(),
    job: c.jobs[0].id,
    title: "Confirm warranty coverage",
    status: "Reopened",
    assignee: "",
    replies: ["Please confirm the next maintenance date."],
  });
  for (let i = 3; i >= 0; i--) {
    const j = job(
      c,
      c.customers[i],
      c.services[i],
      i || river
        ? [
            "Kitchen sink is leaking",
            "Annual service and inspection",
            "System cuts out intermittently",
            "Inspect return vents",
          ][i]
        : "The AC is running, but the house is still warm.",
      day,
    );
    j.window = ["Morning", "11 AM – 1 PM", "Afternoon", "Flexible"][i];
    if (i === 0) {
      j.priority = "Urgent";
      j.id = "repair";
      j.created = stamp(day, 595, zone);
      j.photos = [{ id: "sample-before", kind: "Request" }];
    }
    c.jobs.unshift(j);
    c.events.unshift({
      id: id(),
      job: j.id,
      at: j.created,
      actor: c.customers[i].name,
      text: "Service requested · " + j.window,
      internal: false,
    });
  }
  c.messages.push({
    id: id(),
    job: "repair",
    key: "request",
    recipient: c.customers[0].id,
    at: c.jobs[0].created,
    text: "Request received. Dispatch will confirm your appointment.",
    channel: "Email",
    attempts: 1,
    status: "Captured",
    read: [],
  });
  // Demonstrate both sides of a conversation in newly provisioned sandboxes.
  if (!river) {
    const examples: [number, string, number, string][] = [
      [
        1,
        "client1",
        561,
        "Could we keep the maintenance visit between 11 AM and 1 PM?",
      ],
      [
        1,
        "dispatch",
        565,
        "I’ve added your preferred window to the request. We’ll confirm the time once the route is set.",
      ],
      [
        0,
        "client0",
        599,
        "Hi, our AC is running but the house is still warm. Could someone come by this morning?",
      ],
      [
        0,
        "dispatch",
        603,
        "Hi Maya, I’m checking the first opening for you. Can our technician reach the outdoor unit through the side gate?",
      ],
      [
        0,
        "client0",
        609,
        "Yes, I’ll leave it unlocked. The unit is on the left as you come in.",
      ],
      [
        0,
        "dispatch",
        611,
        "Thanks, Maya. I’ll pass that on and send you the arrival time as soon as it’s confirmed.",
      ],
      [0, "client0", 613, "Perfect, thank you. I’ll be home all morning."],
    ];
    for (const [index, senderId, minute, text] of examples) {
      const sender = c.users.find((u) => u.id === senderId)!;
      const customerId = "client" + index;
      const seen = minute !== 613;
      c.messages.push({
        id: id(),
        job: c.jobs[index].id,
        recipient: c.customers[index].id,
        at: stamp(day, minute, zone),
        text,
        channel: "Chat",
        status: "Sent",
        key: id(),
        attempts: 0,
        sender: { id: sender.id, name: sender.name, role: sender.role },
        read: seen ? ["dispatch", customerId] : [senderId],
        seenAt: seen ? stamp(day, minute + 1, zone) : undefined,
        reactions: minute === 611 ? [{ user: customerId, emoji: "👍" }] : [],
      });
    }
  }
  c.events.push({
    id: id(),
    job: "",
    text: c.name + " · Team trial started",
    actor: "FieldPro",
    at: stamp(day, 480, zone),
    internal: true,
  });
  return c;
}
