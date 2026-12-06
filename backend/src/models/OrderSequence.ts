import mongoose, { Document, Schema } from 'mongoose';

export interface IOrderSequence extends Document {
  dateKey: string; // YYYYMMDD
  seq: number;
  updatedAt: Date;
}

const OrderSequenceSchema = new Schema<IOrderSequence>(
  {
    dateKey: {
      type: String,
      required: true,
      unique: true,
      match: [/^\d{8}$/, 'dateKey must be YYYYMMDD'],
    },
    seq: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

export const OrderSequence = mongoose.model<IOrderSequence>('OrderSequence', OrderSequenceSchema);

export const getNextOrderNumber = async (date: Date = new Date()): Promise<string> => {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffsetMs);
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(istDate.getUTCDate()).padStart(2, '0');
  const dateKey = `${year}${month}${day}`;

  const doc = await OrderSequence.findOneAndUpdate(
    { dateKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const padded = String(doc.seq).padStart(4, '0');
  return `ARP-${dateKey}-${padded}`;
};
