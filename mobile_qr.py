import socket
import sys
import qrcode

def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"

def main():
    ip = get_local_ip()
    url = f"http://{ip}:5173"
    print("=" * 60)
    print("   ParkWise Mobile Access (iPhone / Android)")
    print("=" * 60)
    print(f"\n1. Ensure your iPhone is connected to the SAME Wi-Fi network.")
    print(f"2. Open Safari on iPhone and browse directly to:\n   -> {url}")
    print(f"\n3. Or scan the QR code that just opened on your screen!")
    print("=" * 60)

    try:
        img = qrcode.make(url)
        img.save("qr_code.png")
        img.show()
    except Exception as e:
        print(f"Note: Could not open image viewer automatically: {e}")

if __name__ == "__main__":
    main()

