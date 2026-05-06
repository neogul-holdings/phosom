export interface FrameData {
  url: string;
  type: any;
  backgroundColor?: string;
  backgroundImage?: string;
}

export interface FrameType {
  id: string;
  name: string;
  ratio?: number;
  slots: number;
  icon?: string;
  paddingX?: number;
  paddingY?: number;
  gap?: number;
  footer?: number;
  category?: string;
  canvasSize?: { width: number; height: number };
  slotData?: any[];
  operations?: any[];
}
