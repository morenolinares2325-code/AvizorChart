"use client";

import { Field, inputClass } from "@/components/screener/filters/filterUi";
import type { TechnicalModule } from "@/lib/screenerEngine";

export function TechnicalModuleCompactFields({
  module,
  onChange,
}: {
  module: TechnicalModule;
  onChange: (next: TechnicalModule) => void;
}) {
  switch (module.kind) {
    case "rsi":
      return (
        <div className="grid grid-cols-3 gap-2">
          <Field label="Periodo">
            <input
              type="number"
              className={inputClass}
              value={module.period}
              onChange={(event) => onChange({ ...module, period: Number(event.target.value) })}
            />
          </Field>
          <Field label="Sobreventa">
            <input
              type="number"
              className={inputClass}
              value={module.oversold}
              onChange={(event) => onChange({ ...module, oversold: Number(event.target.value) })}
            />
          </Field>
          <Field label="Sobrecompra">
            <input
              type="number"
              className={inputClass}
              value={module.overbought}
              onChange={(event) => onChange({ ...module, overbought: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "supertrend":
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="ATR periodo">
            <input
              type="number"
              className={inputClass}
              value={module.atrPeriod}
              onChange={(event) => onChange({ ...module, atrPeriod: Number(event.target.value) })}
            />
          </Field>
          <Field label="Multiplicador">
            <input
              type="number"
              step="0.1"
              className={inputClass}
              value={module.multiplier}
              onChange={(event) => onChange({ ...module, multiplier: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "macd":
      return (
        <div className="grid grid-cols-3 gap-2">
          <Field label="Rápida">
            <input
              type="number"
              className={inputClass}
              value={module.fast}
              onChange={(event) => onChange({ ...module, fast: Number(event.target.value) })}
            />
          </Field>
          <Field label="Lenta">
            <input
              type="number"
              className={inputClass}
              value={module.slow}
              onChange={(event) => onChange({ ...module, slow: Number(event.target.value) })}
            />
          </Field>
          <Field label="Señal">
            <input
              type="number"
              className={inputClass}
              value={module.signal}
              onChange={(event) => onChange({ ...module, signal: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "bollinger":
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Longitud">
            <input
              type="number"
              className={inputClass}
              value={module.length}
              onChange={(event) => onChange({ ...module, length: Number(event.target.value) })}
            />
          </Field>
          <Field label="Desv. σ">
            <input
              type="number"
              step="0.1"
              className={inputClass}
              value={module.deviation}
              onChange={(event) => onChange({ ...module, deviation: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "ma-cross":
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Rápida">
            <input
              type="number"
              className={inputClass}
              value={module.fast}
              onChange={(event) => onChange({ ...module, fast: Number(event.target.value) })}
            />
          </Field>
          <Field label="Lenta">
            <input
              type="number"
              className={inputClass}
              value={module.slow}
              onChange={(event) => onChange({ ...module, slow: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "stoch":
      return (
        <Field label="Máx. %K">
          <input
            type="number"
            className={inputClass}
            value={module.maxK}
            onChange={(event) => onChange({ ...module, maxK: Number(event.target.value) })}
          />
        </Field>
      );
    case "williams":
      return (
        <Field label="Máx. %R">
          <input
            type="number"
            className={inputClass}
            value={module.maxR}
            onChange={(event) => onChange({ ...module, maxR: Number(event.target.value) })}
          />
        </Field>
      );
    case "cci":
      return (
        <Field label="Mín. |CCI|">
          <input
            type="number"
            className={inputClass}
            value={module.min}
            onChange={(event) => onChange({ ...module, min: Number(event.target.value) })}
          />
        </Field>
      );
    case "adx":
      return (
        <Field label="Mín. ADX">
          <input
            type="number"
            className={inputClass}
            value={module.min}
            onChange={(event) => onChange({ ...module, min: Number(event.target.value) })}
          />
        </Field>
      );
    case "atr":
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Periodo">
            <input
              type="number"
              className={inputClass}
              value={module.period}
              onChange={(event) => onChange({ ...module, period: Number(event.target.value) })}
            />
          </Field>
          <Field label="Mín. % ATR">
            <input
              type="number"
              step="0.1"
              className={inputClass}
              value={module.minPct}
              onChange={(event) => onChange({ ...module, minPct: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    case "squeeze":
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Longitud">
            <input
              type="number"
              className={inputClass}
              value={module.length}
              onChange={(event) => onChange({ ...module, length: Number(event.target.value) })}
            />
          </Field>
          <Field label="Desviación">
            <input
              type="number"
              step="0.1"
              className={inputClass}
              value={module.deviation}
              onChange={(event) => onChange({ ...module, deviation: Number(event.target.value) })}
            />
          </Field>
        </div>
      );
    default:
      return <p className="text-[10px] text-zinc-600">Sin parámetros editables para este indicador.</p>;
  }
}
