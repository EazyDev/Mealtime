import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import Papa from 'papaparse';

interface RenphoRow {
  'Time of Measurement'?: string;
  'Weight(kg)'?: string;
  'BMI'?: string;
  'Body Fat(%)'?: string;
  'Subcutaneous Fat(%)'?: string;
  'Visceral Fat'?: string;
  'Body Water(%)'?: string;
  'Skeletal Muscle(%)'?: string;
  'Muscle Mass(kg)'?: string;
  'Bone Mass(kg)'?: string;
  'Protein(%)'?: string;
  'BMR(kcal)'?: string;
  'Metabolic Age'?: string;
  [key: string]: string | undefined;
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'CSV file is required' },
        { status: 400 }
      );
    }

    const csvText = await file.text();

    const { data: rows, errors } = Papa.parse<RenphoRow>(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    if (errors.length > 0) {
      console.error('CSV parse errors:', errors);
      return NextResponse.json(
        { error: 'Failed to parse CSV file', details: errors },
        { status: 400 }
      );
    }

    const supabase = createServerClient();
    const metricsToInsert: Array<{
      user_id: string;
      date: string;
      metric_type: string;
      value: number;
      unit: string;
      source: string;
    }> = [];

    for (const row of rows) {
      const timeOfMeasurement = row['Time of Measurement'];
      if (!timeOfMeasurement) continue;

      // Parse date from Renpho format
      const date = new Date(timeOfMeasurement).toISOString().split('T')[0];

      // Extract weight
      const weightStr = row['Weight(kg)'];
      if (weightStr) {
        const weight = parseFloat(weightStr);
        if (!isNaN(weight) && weight > 0) {
          metricsToInsert.push({
            user_id: userId,
            date,
            metric_type: 'weight',
            value: weight,
            unit: 'kg',
            source: 'renpho',
          });
        }
      }

      // Extract body fat
      const bodyFatStr = row['Body Fat(%)'];
      if (bodyFatStr) {
        const bodyFat = parseFloat(bodyFatStr);
        if (!isNaN(bodyFat) && bodyFat > 0) {
          metricsToInsert.push({
            user_id: userId,
            date,
            metric_type: 'body_fat',
            value: bodyFat,
            unit: '%',
            source: 'renpho',
          });
        }
      }
    }

    if (metricsToInsert.length === 0) {
      return NextResponse.json(
        { error: 'No valid metrics found in CSV' },
        { status: 400 }
      );
    }

    // Insert in batches of 100
    let insertedCount = 0;
    const batchSize = 100;

    for (let i = 0; i < metricsToInsert.length; i += batchSize) {
      const batch = metricsToInsert.slice(i, i + batchSize);
      const { error: insertError } = await supabase
        .from('health_metrics')
        .insert(batch);

      if (insertError) {
        console.error('Error inserting health metrics batch:', insertError);
        continue;
      }

      insertedCount += batch.length;
    }

    return NextResponse.json({
      success: true,
      imported: insertedCount,
      total_rows: rows.length,
    });
  } catch (error) {
    console.error('Import health data error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
