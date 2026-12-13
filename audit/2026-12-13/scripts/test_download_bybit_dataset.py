"""Offline dataset-validator tests only; never contacts API or runs a strategy."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('download',Path(__file__).with_name('download_bybit_dataset.py'))
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)


class ValidationTests(unittest.TestCase):
    def row(self,t=0):
        return [str(t),'10','12','9','11','1.25','13.75']

    def check(self,rows,start=0,end=300000):
        return d.validate_candles(rows,start=start,end=end)

    def test_valid(self):
        rows,report=self.check([self.row()])
        self.assertTrue(report['complete'])
        self.assertEqual(rows[0][1],'10')

    def test_missing(self):
        self.assertEqual(self.check([])[1]['missing_count'],1)

    def test_duplicate_fails_closed(self):
        report=self.check([self.row(),self.row()])[1]
        self.assertFalse(report['complete'])
        self.assertEqual(report['duplicates'],1)

    def test_conflicting_duplicate(self):
        a=self.row(); b=self.row(); b[1]='11'
        self.assertFalse(self.check([a,b])[1]['complete'])

    def test_offgrid(self):
        self.assertFalse(self.check([self.row(1)])[1]['complete'])

    def test_nonfinite(self):
        a=self.row(); a[2]='NaN'
        self.assertFalse(self.check([a])[1]['complete'])

    def test_bad_ohlc(self):
        a=self.row(); a[2]='9'
        self.assertFalse(self.check([a])[1]['complete'])

    def test_negative_volume(self):
        a=self.row(); a[5]='-1'
        self.assertFalse(self.check([a])[1]['complete'])

    def test_exclusive_end(self):
        self.assertFalse(self.check([self.row(300000)])[1]['complete'])

    def test_sorting(self):
        rows,report=self.check([self.row(300000),self.row()],end=600000)
        self.assertTrue(report['complete'])
        self.assertEqual(rows[0][0],'0')

    def test_aggregation_closed_constituents(self):
        rows=[self.row(i*300000) for i in range(3)]
        r=d.aggregate15(rows)[0]
        self.assertEqual(r,['0','10','12','9','11','3.75','41.25',902000])

    def test_incomplete_15m_rejected(self):
        with self.assertRaises(ValueError):d.aggregate15([self.row()])

    def test_misaligned_15m_rejected(self):
        with self.assertRaises(ValueError):d.aggregate15([self.row(i*300000) for i in [1,2,3]])

    def test_missing_funding_not_zero(self):
        rows,report=d.funding_check([])
        self.assertEqual(rows,[])
        self.assertFalse(report['complete_against_8h_diagnostic'])
        self.assertEqual(len(report['missing_8h_grid_ms']),1185)

    def test_full_signed_funding_grid(self):
        rows=[{'symbol':'BTCUSDT','fundingRateTimestamp':str(t),'fundingRate':'-0.00001'} for t in range(d.START,d.END,28800000)]
        output,report=d.funding_check(rows)
        self.assertTrue(report['complete_against_8h_diagnostic'])
        self.assertEqual(output[0][1],'-0.00001')

    def test_fixed_window_counts(self):
        self.assertEqual((d.END-d.START)//d.STEP,113760)
        self.assertEqual((d.END-d.EVAL_START)//d.STEP,105120)
        self.assertEqual(len(d.windows(d.START,d.END,d.STEP*1000)),114)


if __name__=='__main__':unittest.main(verbosity=2)
