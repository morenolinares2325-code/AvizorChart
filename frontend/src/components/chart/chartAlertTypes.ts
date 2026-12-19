export type AlertSide = "buy" | "sell";
export type AlertChannel = "screen" | "telegram" | "email";
export type AlertCompare = "below" | "above" | "cross_above" | "cross_below";

export type AlertRuleKind = "native" | "threshold" | "cross" | "zero" | "hist" | "price" | "compare";

export interface AlertCustomRule {
  plot: string;
  plotLabel: string;
  compare: AlertCompare;
  level: number;
}

export interface AlertConditionOption {
  id: string;
  label: string;
  side: AlertSide;
  kind: AlertRuleKind;
  nativeId?: string;
  plot?: string;
  plot2?: string;
  level?: number;
  compare?: AlertCompare;
}

export interface ChartAlert {
  id: string;
  ticker: string;
  interval: string;
  indicatorId: string;
  indicatorLabel: string;
  conditionId: string;
  conditionLabel: string;
  side: AlertSide;
  custom?: AlertCustomRule;
  channels: AlertChannel[];
  telegramToken: string;
  telegramChat: string;
  emailTo: string;
  enabled: boolean;
  createdAt: number;
  lastFiredBar: number | null;
  lastError?: string;
}

export interface AlertFire {
  id: string;
  alertId: string;
  ticker: string;
  interval: string;
  side: AlertSide;
  title: string;
  message: string;
  at: number;
  channels: AlertChannel[];
}

export const ALERTS_STORAGE_KEY = "avizor.chart.alerts.v1";
export const ALERT_FIRE_EVENT = "avizor.chart.alert-fire";
export const ALERTS_CHANGED_EVENT = "avizor.chart.alerts";
