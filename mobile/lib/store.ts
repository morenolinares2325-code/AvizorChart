import { create } from 'zustand'
import { AccionSeguida, Portafolio } from './types'

interface RadarStore {
  acciones: AccionSeguida[]
  portafolios: Portafolio[]
  loading: boolean
  error: string | null
  setData: (acciones: AccionSeguida[], portafolios: Portafolio[]) => void
  setLoading: (v: boolean) => void
  setError: (v: string | null) => void
}

export const useRadarStore = create<RadarStore>((set) => ({
  acciones: [],
  portafolios: [],
  loading: false,
  error: null,
  setData: (acciones, portafolios) => set({ acciones, portafolios, loading: false, error: null }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
}))
