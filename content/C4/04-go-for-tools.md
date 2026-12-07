---
id: C4-04
title: "Go สำหรับเขียนเครื่องมือโจมตี/ป้องกัน"
minutes: 20
sources:
  - "ไม่ได้มาจากหนังสือ — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (external drive Ebook ไม่ได้เสียบตอนเขียนบทนี้) ควรตรวจกับเอกสารทางการ go.dev ก่อนใช้งานจริง ตัวแปลภาษา Go ไม่ได้ติดตั้งในเครื่องที่ใช้พัฒนาคอร์สนี้ จึงไม่มีการคอมไพล์/รันจริงประกอบบท โค้ดตัวอย่างเป็นแนวคิดที่ยังไม่ได้ทดสอบรันจริง ควรตรวจสอบ syntax ก่อนใช้งาน"
glossary:
  - { en: "goroutine", say: "โกรูทีน", th: "หน่วยงานขนาดเล็กที่ Go รันแบบ concurrent (พร้อมกันหลายงาน) โดยใช้ทรัพยากรน้อยกว่า thread ทั่วไปมาก", ex: "A port scanner can launch thousands of goroutines." }
  - { en: "channel", say: "แชนเนล", th: "ท่อสื่อสารระหว่าง goroutine เพื่อส่งข้อมูล/ผลลัพธ์กลับมาอย่างปลอดภัย", ex: "Results are sent back through a channel." }
  - { en: "static binary", say: "สแตติก ไบนารี", th: "ไฟล์โปรแกรมที่คอมไพล์แล้วรันได้เลยโดยไม่ต้องติดตั้ง runtime/dependency เพิ่ม", ex: "Go compiles to a single static binary, easy to deploy on a target." }
  - { en: "cross-compile", say: "ครอส คอมไพล์", th: "คอมไพล์โปรแกรมสำหรับ OS/CPU อื่นจากเครื่องที่ใช้พัฒนา", ex: "Cross-compile for Windows while developing on Linux." }
---

## ทำไม Go เป็นที่นิยมสำหรับเครื่องมือด้านความปลอดภัย
เครื่องมือด้านความปลอดภัยที่ใช้กันแพร่หลายในปัจจุบันหลายตัว (เช่น `nuclei`, `subfinder`, `gobuster`) เขียนด้วย Go เพราะ:
- **คอมไพล์เป็น static binary:** ได้ไฟล์เดียวที่รันได้ทันทีบนเครื่องเป้าหมาย/เครื่องทดสอบ โดยไม่ต้องติดตั้ง interpreter หรือ dependency เพิ่ม (ต่างจาก Python ที่ต้องมี Python runtime + library ติดตั้งไว้ก่อน)
- **Concurrency ในตัวที่ใช้งานง่าย:** `goroutine` และ `channel` ทำให้เขียนโปรแกรมที่ทำงานพร้อมกันหลายอย่าง (เช่น สแกนหลาย port/host พร้อมกัน) ได้ง่ายและใช้ทรัพยากรน้อยกว่าการเขียน thread/process แบบภาษาอื่น
- **เร็วกว่า Python อย่างมี significant** สำหรับงานที่ต้องประมวลผล/เชื่อมต่อจำนวนมาก (เช่น สแกน subdomain หลักหมื่นรายการ)
- **Cross-compile ง่าย:** คอมไพล์จากเครื่อง Linux ให้ได้ binary สำหรับ Windows/macOS ได้ในคำสั่งเดียว เหมาะกับ lab ที่มีเครื่องเป้าหมายหลาย OS

## ตัวอย่างแนวคิด: port scanner แบบ concurrent (ยังไม่ได้ทดสอบรันจริง — ตรวจ syntax ก่อนใช้)
```go
package main

import (
    "fmt"
    "net"
    "time"
)

func scan(host string, port int, results chan<- int) {
    addr := fmt.Sprintf("%s:%d", host, port)
    conn, err := net.DialTimeout("tcp", addr, 500*time.Millisecond)
    if err == nil {
        conn.Close()
        results <- port   // ส่ง port ที่เปิดเข้า channel
    } else {
        results <- -1
    }
}

func main() {
    host := "127.0.0.1"   // ใช้กับ lab ของตัวเองเท่านั้น
    results := make(chan int)
    for port := 1; port <= 1024; port++ {
        go scan(host, port, results)   // ยิง goroutine หนึ่งตัวต่อ port
    }
    for i := 0; i < 1024; i++ {
        if p := <-results; p != -1 {
            fmt.Println("open:", p)
        }
    }
}
```
เทียบกับ `content/logs/tools/portscan_lite.py` ที่คอร์สนี้ใช้สแกน loopback ด้วย Python (C1-01) — เวอร์ชัน Go จะสแกนเร็วกว่ามากเมื่อจำนวน port/host เพิ่มขึ้น เพราะ goroutine นับพันตัวทำงานพร้อมกันได้โดยใช้หน่วยความจำน้อยกว่า thread ของ Python มาก (Python มี Global Interpreter Lock ที่จำกัด concurrency ของ CPU-bound work ด้วย)

## ข้อควรระวังของ concurrency (channel/goroutine)
- **Race condition:** ถ้า goroutine หลายตัวเขียนตัวแปรร่วมกันโดยไม่มีการป้องกัน (mutex หรือ channel) ผลลัพธ์อาจผิดพลาดแบบสุ่ม ไม่คงที่
- **Resource exhaustion:** ยิง goroutine เปิด connection พร้อมกันมากเกินไป (เช่นหมื่นตัวพร้อมกันไปยัง host เดียว) อาจทำให้เครื่องเป้าหมายหรือเครื่องตัวเองโอเวอร์โหลด ควรจำกัดจำนวน concurrent ด้วย pattern เช่น worker pool (channel ที่มี buffer ขนาดจำกัด)

## มุมมอง Security
- **Blue:** เครื่องมือสแกนที่เร็วมาก (เช่นเขียนด้วย Go) ทำให้การสแกนเครือข่ายขนาดใหญ่เป็นไปได้ในเวลาสั้น ทีม Blue ควรคาดการณ์ว่า traffic สแกนจำนวนมากในเวลาสั้นมาก (connection นับพันใน 1 วินาที) เป็นสัญญาณที่ IDS/rate-limiting ต้องจับได้ (B3)
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** การเขียนเครื่องมือเองทำให้เข้าใจกลไกเบื้องหลังเครื่องมือสำเร็จรูป (เช่น nmap) มากกว่าการใช้เฉยๆ แต่ต้องจำกัด concurrency ให้สมเหตุสมผลกับเป้าหมายที่ได้รับอนุญาตเสมอ ไม่ยิงสแกนแบบรุนแรงเกินไปแม้ในเครื่องตัวเอง

## ลองทำ
1. ติดตั้ง Go (go.dev) บนเครื่องตัวเอง แล้วลองคอมไพล์โค้ดตัวอย่างข้างบน (`go run main.go`) ดูว่าสแกน localhost เจอ port อะไรเปิดอยู่
2. ปรับโค้ดให้จำกัด concurrency ไม่เกิน 50 goroutine พร้อมกัน (ใช้ worker pool pattern) แล้วอธิบายว่าทำไมต้องจำกัด
3. เปรียบเทียบเวลาที่ใช้สแกน port 1-1024 ระหว่างเวอร์ชัน Go กับ `content/logs/tools/portscan_lite.py` (Python) บนเครื่องเดียวกัน

## ทดสอบตัวเอง
1. ทำไมเครื่องมือด้านความปลอดภัยหลายตัวเขียนด้วย Go — **เฉลย** คอมไพล์เป็น static binary รันง่ายไม่ต้องติดตั้ง dependency, มี concurrency ในตัวที่ใช้ทรัพยากรน้อย และเร็วกว่าภาษา interpreted อย่าง Python
2. goroutine กับ channel ทำหน้าที่อะไร — **เฉลย** goroutine คือหน่วยงานที่รันแบบ concurrent ใช้ทรัพยากรน้อย ส่วน channel คือท่อสื่อสารที่ให้ goroutine ส่งข้อมูล/ผลลัพธ์กลับมาอย่างปลอดภัย
3. race condition เกิดขึ้นได้อย่างไรใน concurrent program — **เฉลย** เมื่อ goroutine หลายตัวเขียนตัวแปรร่วมกันโดยไม่มีการป้องกัน (mutex/channel) ทำให้ผลลัพธ์ผิดพลาดแบบสุ่ม
4. ทำไมต้องจำกัดจำนวน goroutine ที่ยิง connection พร้อมกัน — **เฉลย** เพื่อไม่ให้เกิด resource exhaustion ทั้งฝั่งเครื่องตัวเองและเครื่องเป้าหมาย
5. static binary ของ Go มีข้อดีอย่างไรเมื่อใช้ในงาน lab/ทดสอบ — **เฉลย** นำไฟล์เดียวไปรันบนเครื่องทดสอบได้ทันทีโดยไม่ต้องติดตั้ง runtime/library เพิ่ม
