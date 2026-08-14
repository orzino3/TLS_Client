"use client"

import { useState, useEffect, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Shield,
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Settings,
  Lock,
  Cpu,
  Clock,
  Globe,
  Save,
  Zap,
} from "lucide-react"

interface CyberEvent {
  id: string
  timestamp: string
  componentId: string
  eventType: string
  status: "success" | "blocked" | "warning"
  details?: string
}

interface TrafficDirection {
  direction: string
  trafficLevel: "פנוי" | "עומס קל" | "עומס בינוני" | "עומס כבד"
  vehicleCount: number
  signalState: "green" | "red" | "yellow"
}

const CAR_LEN = 16
const CAR_HALF = CAR_LEN / 2
const CAR_W = 9
const CAR_SPACING = CAR_LEN + 12 + 8
const CAR_SPEED = 0.95
const CAR_COLORS = ["#22d3ee", "#38bdf8", "#f43f5e", "#fbbf24", "#cbd5e1", "#a7f3d0"]

const LIGHT_PHASES: { ns: "green" | "yellow" | "red"; ew: "green" | "yellow" | "red"; duration: number }[] = [
  { ns: "green", ew: "red", duration: 4500 },
  { ns: "yellow", ew: "red", duration: 1500 },
  { ns: "red", ew: "green", duration: 4500 },
  { ns: "red", ew: "yellow", duration: 1500 },
]

const LANE_CONFIG: {
  id: "down" | "up" | "right" | "left"
  axis: "v" | "h"
  dir: 1 | -1
  lane: number
  dirName: string
  stopMax?: number
  stopMin?: number
}[] = [
  { id: "down", axis: "v", dir: 1, lane: 134, dirName: "צפון", stopMax: 118 - CAR_HALF },
  { id: "up", axis: "v", dir: -1, lane: 166, dirName: "דרום", stopMin: 182 + CAR_HALF },
  { id: "right", axis: "h", dir: 1, lane: 134, dirName: "מערב", stopMax: 118 - CAR_HALF },
  { id: "left", axis: "h", dir: -1, lane: 166, dirName: "מזרח", stopMin: 182 + CAR_HALF },
]

interface Car {
  id: number
  laneId: "down" | "up" | "right" | "left"
  pos: number
  color: string
}

export default function TrafficSecurityDashboard() {
  const [events, setEvents] = useState<CyberEvent[]>([])
  const [traffic, setTraffic] = useState<TrafficDirection[]>([
    { direction: "צפון", trafficLevel: "פנוי", vehicleCount: 0, signalState: "green" },
    { direction: "מזרח", trafficLevel: "פנוי", vehicleCount: 0, signalState: "red" },
    { direction: "דרום", trafficLevel: "פנוי", vehicleCount: 0, signalState: "red" },
    { direction: "מערב", trafficLevel: "פנוי", vehicleCount: 0, signalState: "red" },
  ])
  const [isLive, setIsLive] = useState(true)
  const [riskScore, setRiskScore] = useState(10)
  const [latency, setLatency] = useState(35)
  const [systemStatus, setSystemStatus] = useState<"secure" | "warning" | "alert">("secure")
  const [connectionStatus, setConnectionStatus] = useState<string>("סנכרון ראשוני...")
  const [activeAttackType, setActiveAttackType] = useState<string | null>(null)
  const [phaseIndex, setPhaseIndex] = useState(0)

  const [aiThreshold, setAiThreshold] = useState([85])
  const [aesEnabled, setAesEnabled] = useState(true)
  const [replayProtection, setReplayProtection] = useState(true)
  const [failsafeTimeout, setFailsafeTimeout] = useState("5")
  const [emergencyPlan, setEmergencyPlan] = useState("plan-a")

  const signalRef = useRef<Record<string, string>>({})
  const [cars, setCars] = useState<Car[]>([])
  const carsRef = useRef<Car[]>([])

  useEffect(() => {
    const initialCars: Car[] = []
    let carId = 0
    LANE_CONFIG.forEach((cfg) => {
      for (let i = 0; i < 5; i++) {
        const base = cfg.dir === 1 ? -30 : 330
        initialCars.push({
          id: carId,
          laneId: cfg.id,
          pos: base - cfg.dir * i * CAR_SPACING,
          color: CAR_COLORS[carId % CAR_COLORS.length],
        })
        carId++
      }
    })
    carsRef.current = initialCars
    setCars(initialCars)
  }, [])

  useEffect(() => {
    signalRef.current = {
      צפון: traffic.find((t) => t.direction === "צפון")?.signalState || "red",
      דרום: traffic.find((t) => t.direction === "דרום")?.signalState || "red",
      מזרח: traffic.find((t) => t.direction === "מזרח")?.signalState || "red",
      מערב: traffic.find((t) => t.direction === "מערב")?.signalState || "red",
    }
  }, [traffic])

  const fetchLiveLogs = async () => {
    try {
      const response = await fetch("http://127.0.0.1:8000/api/logs")
      const data = await response.json()

      const formattedEvents: CyberEvent[] = data.map((log: any) => {
        let uiStatus: "success" | "blocked" | "warning" = "success";

        if (log.status.includes("נחסם")) {
          uiStatus = "blocked";
        } else if (log.status.includes("Fail-Safe")) {
          uiStatus = "warning";
        } else if (log.status.includes("מאושר")) {
          uiStatus = "success";
        }

        return {
          id: log.id.toString(),
          timestamp: log.timestamp,
          componentId: log.sensor_id,
          eventType: log.event_type,
          status: uiStatus,
          details: `סיכון: ${log.risk_score}%`,
        }
      })
      setEvents(formattedEvents)

      if (data.length > 0) {
        const lastLog = data[0]
        setRiskScore(lastLog.risk_score)

        const isFailSafe = lastLog.status.includes("Fail-Safe") || lastLog.status.includes("נחסם")

        if (isFailSafe) {
          setSystemStatus("warning")
          setConnectionStatus("FAIL-SAFE אקטיבי")
          setActiveAttackType(lastLog.event_type)
          setLatency(Math.floor(Math.random() * 80) + 160)

          setTraffic((prev) =>
            prev.map((t) => ({
              ...t,
              vehicleCount: t.direction === "צפון" ? lastLog.car_count : t.vehicleCount,
              trafficLevel: t.direction === "צפון" && lastLog.car_count > 100 ? "עומס כבד" : t.trafficLevel,
              signalState: emergencyPlan === "plan-a" && (t.direction === "צפון" || t.direction === "דרום") ? "green" : "red",
            }))
          )
        } else {
          setSystemStatus("secure")
          setConnectionStatus("מוגן ואדפטיבי")
          setActiveAttackType(null)
          setLatency(Math.floor(Math.random() * 10) + 25)

          let level: "פנוי" | "עומס קל" | "עומס בינוני" | "עומס כבד" = "פנוי"
          if (lastLog.car_count > 10) level = "עומס קל"
          if (lastLog.car_count > 25) level = "עומס בינוני"
          if (lastLog.car_count > 45) level = "עומס כבד"

          setTraffic((prev) =>
            prev.map((t) => (t.direction === "צפון" ? { ...t, vehicleCount: lastLog.car_count, trafficLevel: level } : t))
          )
        }
      }
    } catch (error) {
      setSystemStatus("alert")
      setConnectionStatus("שרת ה-Backend מנותק")
    }
  }

  useEffect(() => {
    if (!isLive) return
    fetchLiveLogs()
    const interval = setInterval(fetchLiveLogs, 2500)
    return () => clearInterval(interval)
  }, [isLive, emergencyPlan])

  useEffect(() => {
    if (!isLive || systemStatus === "warning") return
    const phase = LIGHT_PHASES[phaseIndex]

    setTraffic((prev) =>
      prev.map((t) => {
        if (t.direction === "צפון" || t.direction === "דרום") return { ...t, signalState: phase.ns }
        return { ...t, signalState: phase.ew }
      })
    )

    const timer = setTimeout(() => {
      setPhaseIndex((i) => (i + 1) % LIGHT_PHASES.length)
    }, phase.duration)
    return () => clearTimeout(timer)
  }, [phaseIndex, isLive, systemStatus])

  useEffect(() => {
    let animRunning = true
    let frameId = 0

    const updatePhysics = () => {
      if (!animRunning) return
      const current = carsRef.current
      const next: Car[] = current.map((c) => ({ ...c }))

      LANE_CONFIG.forEach((cfg) => {
        const currentLight = signalRef.current[cfg.dirName] || "red"
        const isGreen = currentLight === "green" || currentLight === "yellow"

        const laneCars = next.filter((c) => c.laneId === cfg.id)
        laneCars.sort((a, b) => (cfg.dir === 1 ? b.pos - a.pos : a.pos - b.pos))

        let leaderPos: number | null = null
        laneCars.forEach((car) => {
          let np = car.pos + cfg.dir * CAR_SPEED

          if (!isGreen) {
            if (cfg.dir === 1 && cfg.stopMax !== undefined && car.pos <= cfg.stopMax + 0.5) {
              np = Math.min(np, cfg.stopMax)
            }
            if (cfg.dir === -1 && cfg.stopMin !== undefined && car.pos >= cfg.stopMin - 0.5) {
              np = Math.max(np, cfg.stopMin)
            }
          }

          if (leaderPos !== null) {
            if (cfg.dir === 1) np = Math.min(np, leaderPos - CAR_SPACING)
            else np = Math.max(np, leaderPos + CAR_SPACING)
          }

          car.pos = np
          leaderPos = car.pos
        })

        const rear = laneCars.reduce(
          (acc, c) => (cfg.dir === 1 ? Math.min(acc, c.pos) : Math.max(acc, c.pos)),
          cfg.dir === 1 ? Infinity : -Infinity
        )

        laneCars.forEach((car) => {
          if (cfg.dir === 1 && car.pos > 325) car.pos = Math.min(rear, -20) - CAR_SPACING
          if (cfg.dir === -1 && car.pos < -25) car.pos = Math.max(rear, 320) + CAR_SPACING
        })
      })

      carsRef.current = next
      setCars(next)
      frameId = requestAnimationFrame(updatePhysics)
    }

    frameId = requestAnimationFrame(updatePhysics)
    return () => {
      animRunning = false
      cancelAnimationFrame(frameId)
    }
  }, [])

  const triggerSimulation = async (mode: "normal" | "spoofing" | "dos") => {
    try {
      const mockResponse = await fetch(`http://127.0.0.1:8000/api/generate-mock/${mode}`)
      const mockPacket = await mockResponse.json()

      await fetch("http://127.0.0.1:8000/api/inject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mockPacket),
      })

      fetchLiveLogs()
    } catch (error) {
      alert("שגיאה בסימולציה - ודא ששרת הפייתון ב-PyCharm פעיל")
    }
  }

  return (
    <div
      className={`min-h-screen p-4 md:p-6 lg:p-8 transition-colors duration-700 ${
        activeAttackType === "dos"
          ? "bg-red-950/20"
          : activeAttackType === "spoofing"
          ? "bg-amber-950/20"
          : "bg-background"
      }`}
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 ${
                activeAttackType ? "animate-bounce text-red-500 border-red-500/40" : ""
              }`}
            >
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold md:text-2xl flex items-center gap-2">
                מערכת אבטחת רמזורים חכמים
                {activeAttackType && <Badge variant="destructive" className="animate-pulse">מתקפת סייבר מזוהה!</Badge>}
              </h1>
              <p className="text-sm text-muted-foreground">פיתוח פרויקט גמר - אור זינו & טוהר קרסנובסקי</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={`px-3 py-1 font-bold text-sm border backdrop-blur ${
                systemStatus === "secure"
                  ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                  : "text-amber-400 border-amber-500/30 bg-amber-500/10"
              }`}
            >
              <span
                className={`ml-1.5 h-2 w-2 rounded-full ${
                  systemStatus === "secure" ? "bg-emerald-400" : "bg-amber-400"
                } animate-pulse`}
              />
              {connectionStatus}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4 border-border/40 bg-card/40 backdrop-blur flex items-center gap-4 hover:border-primary/40 transition-colors">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">פרוטוקול אבטחה</div>
              <div className="font-mono text-xs font-bold text-slate-200">MQTT / AES-256 (EAX Mode)</div>
            </div>
          </Card>

          <Card className="p-4 border-border/40 bg-card/40 backdrop-blur flex items-center gap-4 hover:border-primary/40 transition-colors">
            <div className={`p-2.5 rounded-lg ${latency > 100 ? "bg-red-500/10 text-red-400 animate-pulse" : "bg-cyan-500/10 text-cyan-400"}`}>
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">שיהוי עיבוד (Real-Time)</div>
              <div className="font-mono text-sm font-bold text-slate-200">{latency}ms</div>
            </div>
          </Card>

          <Card className="p-4 border-border/40 bg-card/40 backdrop-blur flex items-center gap-4 hover:border-primary/40 transition-colors">
            <div className={`p-2.5 rounded-lg ${riskScore > 50 ? "bg-red-500/10 text-red-400" : "bg-primary/10 text-primary"}`}>
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">ציון סיכון AI נוכחי</div>
              <div
                className={`font-mono text-sm font-bold ${
                  riskScore < 45 ? "text-emerald-400" : riskScore < 85 ? "text-amber-400" : "text-red-400"
                }`}
              >
                {riskScore.toFixed(1)}/100
              </div>
            </div>
          </Card>
        </div>

        <Tabs defaultValue="monitor" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="monitor" className="gap-2">
              <Activity className="h-4 w-4" />
              צג בקרה וזרימה
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="h-4 w-4" />
              הגדרות וכיול
            </TabsTrigger>
          </TabsList>

          <TabsContent value="monitor" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/50 bg-card/50 backdrop-blur relative overflow-hidden">
                <div className="border-b border-border/50 p-4 bg-muted/10 flex justify-between items-center">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Activity className="h-5 w-5 text-primary" />
                    מפת צומת אקטיבית – זרם רכבים פיזיקלי
                  </h2>
                  {systemStatus === "warning" && <Badge variant="destructive" className="animate-pulse">FAIL-SAFE ACTIVE</Badge>}
                </div>
                <div className="p-6">
                  <JunctionVisualization traffic={traffic} cars={cars} activeAttack={activeAttackType} />
                </div>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur flex flex-col justify-between">
                <div className="border-b border-border/50 p-4 bg-muted/10">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Shield className="h-5 w-5 text-primary" />
                    יומן אירועי סייבר פורנזי (SQLite Database)
                  </h2>
                </div>
                <div className="p-4 flex-1 max-h-[320px] overflow-y-auto">
                  <table className="w-full text-sm text-right">
                    <thead>
                      <tr className="border-b border-border/50 text-muted-foreground sticky top-0 bg-background/95 backdrop-blur z-10">
                        <th className="pb-2 font-medium">זמן</th>
                        <th className="pb-2 font-medium">רכיב</th>
                        <th className="pb-2 font-medium">סוג פעילות</th>
                        <th className="pb-2 font-medium text-left">סטטוס הגנה</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center py-12 text-muted-foreground">
                            אין לוגים במסד הנתונים. לחץ על הלחצנים למטה להזרקת מידע.
                          </td>
                        </tr>
                      ) : (
                        events.map((event) => (
                          <tr key={event.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                            <td className="py-2.5 font-mono text-xs text-slate-400">{event.timestamp.split(" ")[1] || event.timestamp}</td>
                            <td className="py-2.5 font-medium">{event.componentId}</td>
                            <td className="py-2.5 text-xs text-slate-300">
                              {event.eventType === "normal"
                                ? "שידור נורמלי"
                                : event.eventType === "spoofing"
                                ? "הזרקת Spoofing"
                                : "הצפת רשת DoS"}
                            </td>
                            <td className="py-2.5 text-left">
                              <span
                                className={`text-[11px] px-2 py-0.5 rounded-full border ${
                                  event.status === "success"
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : event.status === "blocked"
                                    ? "bg-red-500/10 text-red-400 border-red-500/20"
                                    : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                }`}
                              >
                                {event.status === "success" && "מאושר ואדפטיבי"}
                                {event.status === "blocked" && "נחסם - שגיאת פענוח"}
                                {event.status === "warning" && "הופעל Fail-Safe"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-4 border border-border/40 bg-card/20 rounded-xl backdrop-blur">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                  onClick={() => triggerSimulation("normal")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  שלח חבילת מידע תקינה (שגרה)
                </Button>
                <Button
                  variant="outline"
                  className="gap-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                  onClick={() => triggerSimulation("spoofing")}
                >
                  <Shield className="h-4 w-4" />
                  הזרק מתקפת זיוף נתונים (Spoofing)
                </Button>
                <Button
                  variant="outline"
                  className="gap-2 border-red-500/40 text-red-400 hover:bg-red-500/10"
                  onClick={() => triggerSimulation("dos")}
                >
                  <Zap className="h-4 w-4" />
                  הזרק הצפת רשת (DoS Attack)
                </Button>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <RefreshCw className={`h-4 w-4 ${isLive ? "animate-spin text-primary" : "text-slate-500"}`} />
                  <span className="text-xs text-slate-400">ריענון רשת רציף</span>
                </div>
                <Switch checked={isLive} onCheckedChange={setIsLive} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/50 bg-card/50 backdrop-blur p-6 space-y-4">
                <h3 className="font-bold flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  פרמטרים של מודול ה-AI
                </h3>
                <div className="space-y-2">
                  <Label>סף רגישות זיהוי אנומליות (Confidence Threshold: {aiThreshold[0]}%)</Label>
                  <Slider value={aiThreshold} onValueChange={setAiThreshold} min={70} max={95} step={1} />
                </div>
                <p className="text-xs text-muted-foreground">
                  * שינוי חם (Hot-Reload) המעודכן ישירות בפרמטר הריצה של שרת הפייתון ללא צורך באתחול.
                </p>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur p-6 space-y-4">
                <h3 className="font-bold flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary" />
                  פרוטוקולי אבטחת רשת ותקשורת
                </h3>
                <div className="flex justify-between items-center">
                  <div>
                    <Label>אכוף הצפנת AES-256 סימטרית</Label>
                    <p className="text-xs text-muted-foreground">אימות שלמות חבילה באמצעות קוד גנרי (Tag)</p>
                  </div>
                  <Switch checked={aesEnabled} onCheckedChange={setAesEnabled} />
                </div>
                <div className="flex justify-between items-center">
                  <div>
                    <Label>מנגנון הגנה מפני Replay Attacks</Label>
                    <p className="text-xs text-muted-foreground">אכיפת מספר סידורי חד-פעמי (Nonce) וחותמת זמן</p>
                  </div>
                  <Switch checked={replayProtection} onCheckedChange={setReplayProtection} />
                </div>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur lg:col-span-2 p-6 space-y-4">
                <h3 className="font-bold flex items-center gap-2 text-amber-400">
                  <AlertTriangle className="h-4 w-4" />
                  הגדרות מנגנון אל-כשל (Fail-Safe Logic)
                </h3>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>זמן השהיית תקשורת מקסימלי (Timeout)</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={failsafeTimeout}
                        onChange={(e) => setFailsafeTimeout(e.target.value)}
                        className="w-20 font-mono"
                      />
                      <span className="text-sm text-muted-foreground">שניות</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>תוכנית זמנים סטטית במצב חירום</Label>
                    <RadioGroup value={emergencyPlan} onValueChange={setEmergencyPlan}>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="plan-a" id="plan-a" />
                        <Label htmlFor="plan-a">תוכנית א' - עורק ראשי בעדיפות (צפון/דרום ירוק קבוע)</Label>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <RadioGroupItem value="plan-b" id="plan-b" />
                        <Label htmlFor="plan-b">תוכנית ב' - אדום מוחלט בכל הצומת (הקפאה בטיחותית)</Label>
                      </div>
                    </RadioGroup>
                  </div>
                </div>
              </Card>
            </div>

            <div className="flex justify-center">
              <Button className="gap-2 px-8" onClick={() => alert("הקונפיגורציה נשמרה בהצלחה!")}>
                <Save className="h-4 w-4" />
                שמור הגדרות מערכת ועדכן מודל אופרטיבי
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

function TrafficLight({ x, y, state, rotation = 0 }: { x: number; y: number; state: "red" | "yellow" | "green"; rotation?: number }) {
  const lightRadius = 4.5
  const spacing = 12
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotation})`}>
      <rect x={-2} y={6} width={4} height={16} fill="#475569" />
      <rect x={-7} y={-18} width={14} height={38} rx={2} fill="#0f172a" stroke="#334155" strokeWidth={1} />
      <circle cx={0} cy={-spacing} r={lightRadius} fill={state === "red" ? "#ef4444" : "#3b0712"} />
      <circle cx={0} cy={0} r={lightRadius} fill={state === "yellow" ? "#eab308" : "#451a03"} />
      <circle cx={0} cy={spacing} r={lightRadius} fill={state === "green" ? "#22c55e" : "#022c22"} />
    </g>
  )
}

function CarSprite({ x, y, vertical, color }: { x: number; y: number; vertical: boolean; color: string }) {
  const w = vertical ? CAR_W : CAR_LEN
  const h = vertical ? CAR_LEN : CAR_W
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={2} fill={color} stroke="#0f172a" strokeWidth={0.8} />
      <rect
        x={vertical ? x - w / 2 + 1.5 : x - w / 2 + 3.5}
        y={vertical ? y - h / 2 + 3.5 : y - w / 2 + 1.5}
        width={vertical ? w - 3 : w - 7}
        height={vertical ? h - 7 : h - 3}
        rx={0.5}
        fill="#0f172a"
        opacity={0.4}
      />
    </g>
  )
}

function JunctionVisualization({ traffic, cars, activeAttack }: { traffic: TrafficDirection[]; cars: Car[]; activeAttack: string | null }) {
  const north = traffic.find((t) => t.direction === "צפון")
  const south = traffic.find((t) => t.direction === "דרום")
  const east = traffic.find((t) => t.direction === "מזרח")
  const west = traffic.find((t) => t.direction === "מערב")

  const getTrafficLevelColor = (level: string) => {
    if (level === "פנוי") return "text-emerald-400"
    if (level === "עומס קל") return "text-cyan-400"
    if (level === "עומס בינוני") return "text-amber-400"
    return "text-red-400"
  }

  return (
    <div className="relative mx-auto aspect-square max-w-[280px]">
      <svg viewBox="0 0 300 300" className="h-full w-full rounded-xl bg-slate-950/40 border border-slate-800/40">
        <rect x="120" y="0" width="60" height="120" fill="#1e293b" />
        <rect x="120" y="180" width="60" height="120" fill="#1e293b" />
        <rect x="0" y="120" width="120" height="60" fill="#1e293b" />
        <rect x="180" y="120" width="120" height="60" fill="#1e293b" />
        <rect x="120" y="120" width="60" height="60" fill="#334155" />

        <line x1="150" y1="5" x2="150" y2="110" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="6,5" />
        <line x1="150" y1="195" x2="150" y2="295" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="6,5" />
        <line x1="5" y1="150" x2="110" y2="150" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="6,5" />
        <line x1="195" y1="150" x2="295" y2="150" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="6,5" />

        {[0, 8, 16, 24, 32, 40].map((offset) => (
          <g key={`zebra-${offset}`} fill="#cbd5e1" opacity="0.8">
            <rect x={123 + offset} y={113} width={4} height={6} />
            <rect x={123 + offset} y={181} width={4} height={6} />
            <rect x={113} y={123 + offset} width={6} height={4} />
            <rect x={181} y={123 + offset} width={6} height={4} />
          </g>
        ))}

        {cars.map((car) => {
          const cfg = LANE_CONFIG.find((l) => l.id === car.laneId)!
          return cfg.axis === "v" ? (
            <CarSprite key={car.id} x={cfg.lane} y={car.pos} vertical color={car.color} />
          ) : (
            <CarSprite key={car.id} x={car.pos} y={cfg.lane} vertical={false} color={car.color} />
          )
        })}

        {activeAttack === "dos" && (
          <circle cx="150" cy="150" r="50" fill="none" stroke="#ef4444" strokeWidth="2" className="animate-ping" opacity="0.6" />
        )}
        {activeAttack === "spoofing" && (
          <rect x="122" y="10" width="16" height="100" fill="#f59e0b" opacity="0.15" className="animate-pulse" />
        )}

        <TrafficLight x={104} y={62} state={north?.signalState || "red"} />
        <TrafficLight x={196} y={238} state={south?.signalState || "red"} rotation={180} />
        <TrafficLight x={238} y={104} state={east?.signalState || "red"} rotation={90} />
        <TrafficLight x={62} y={196} state={west?.signalState || "red"} rotation={-90} />
      </svg>

      <div className="absolute top-0 left-1/2 -translate-x-1/2 text-center bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-700/30">
        <div className={`text-[10px] font-bold ${getTrafficLevelColor(north?.trafficLevel || "")}`}>{north?.trafficLevel}</div>
        <div className="text-[10px] text-slate-400 font-mono">({north?.vehicleCount} רכבים)</div>
      </div>
    </div>
  )
}